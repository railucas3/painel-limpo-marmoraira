import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Stage, Layer, Rect, Group, Circle, Line, Text } from 'react-konva';
import { ArrowDown, ArrowUp, Eye, EyeOff, Grid3X3, Lock, Maximize2, RotateCw, Trash2, Unlock, ZoomIn, ZoomOut } from 'lucide-react';
import { serviceReferenceValue, elementReferenceValue } from '../utils/pricing';
import { SERVICE_BLUEPRINT } from '../utils/services';

const FIELD_LABEL = { comprimento: 'Comprimento (cm)', altura: 'Altura (cm)', quantidade: 'Quantidade' };

/**
 * MODELO CANÓNICO (corrige Problema 1 e 2):
 * Todas as posições (x, y) e dimensões (widthCm, heightCm) são guardadas em
 * CENTÍMETROS REAIS, relativas ao canto superior-esquerdo da pedra-mãe.
 * Os pixels só existem no momento do render, via um ÚNICO fator `pxPerCm`.
 * Assim o editor, a figura de preview, o PDF e (futuro) o 3D partilham o mesmo
 * modelo e ficam consistentes por construção. Mudar o zoom já não desloca nada.
 */

const ELEMENT_CONFIG = {
  cuba: { label: 'Cuba', widthLabel: 'Largura', heightLabel: 'Profundidade', accent: '#ef4444', fill: 'rgba(254, 226, 226, 0.92)' },
  cooktop: { label: 'Cooktop', widthLabel: 'Largura', heightLabel: 'Profundidade', accent: '#10b981', fill: 'rgba(209, 250, 229, 0.96)' },
  areaMolhada: { label: 'Área Molhada', widthLabel: 'Largura', heightLabel: 'Altura', accent: '#3b82f6', fill: 'rgba(219, 234, 254, 0.9)' },
  areaSeca: { label: 'Área Seca', widthLabel: 'Largura', heightLabel: 'Altura', accent: '#f59e0b', fill: 'rgba(254, 243, 199, 0.9)' },
};

const SERVICE_CONFIG = {
  filete: { label: 'Filete', accent: '#10b981' },
  tira: { label: 'Tira', accent: '#14b8a6' },
  borda: { label: 'Borda', accent: '#8b5cf6' },
  frontao: { label: 'Frontão', accent: '#2563eb' },
  saia: { label: 'Saia', accent: '#f59e0b' },
  rodapia: { label: 'Rodapé', accent: '#06b6d4' },
  rebaixoItaliano: { label: 'Rebaixo Italiano', accent: '#475569' },
  furos: { label: 'Furos', accent: '#ef4444' },
  recorteCanto: { label: 'Recorte de Canto', accent: '#f97316' },
};

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const getServiceDrawingSize = (serviceKey, service) => {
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
};

const PAD = 80; // margem em px à volta da pedra (espaço p/ serviços livres e cotas)

export default function TechnicalCanvas({
  widthCm,
  heightCm,
  onUpdate,
  elements = [],
  setElements,
  services = [],
  onUpdateService,
  onRemoveService,
  stones = [],
  defaultStoneId = '',
}) {
  const [scale, setScale] = useState(1);
  const [selectedObject, setSelectedObject] = useState(null);
  const [showGrid, setShowGrid] = useState(false);
  const [gridSize, setGridSize] = useState(5); // cm
  const stageRef = useRef(null);

  // ── Conversão única cm <-> px ──────────────────────────────────────────────
  const pxPerCm = 2 * scale;
  const cmToPx = (cm) => cm * pxPerCm;

  const stoneW = cmToPx(widthCm || 0);
  const stoneH = cmToPx(heightCm || 0);
  const originX = PAD;
  const originY = PAD;
  const stageWidth = Math.max(880, stoneW + PAD * 2 + 240);
  const stageHeight = Math.max(560, stoneH + PAD * 2);

  const formatCurrency = (value) => `R$ ${Number(value || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
  const getStonePrice = (stoneId) => Number(stones.find((stone) => `${stone.id}` === `${stoneId}`)?.price || 0);

  // ── Camadas (ordenadas por z) ──────────────────────────────────────────────
  const layers = useMemo(() => {
    const elementLayers = elements.map((element, index) => ({
      id: element.id,
      kind: 'element',
      label: ELEMENT_CONFIG[element.type]?.label || 'Elemento',
      object: element,
      accent: ELEMENT_CONFIG[element.type]?.accent || '#64748b',
      order: element.zIndex ?? index,
    }));
    const serviceLayers = services.map((drawing, index) => ({
      id: drawing.id,
      kind: 'service',
      label: SERVICE_CONFIG[drawing.serviceKey]?.label || 'Serviço',
      object: drawing,
      accent: SERVICE_CONFIG[drawing.serviceKey]?.accent || '#64748b',
      order: drawing.zIndex ?? elements.length + index,
    }));
    return [...elementLayers, ...serviceLayers].sort((a, b) => a.order - b.order);
  }, [elements, services]);

  const selectedLayer = useMemo(
    () => layers.find((layer) => layer.id === selectedObject?.id && layer.kind === selectedObject?.kind) || null,
    [layers, selectedObject],
  );

  // ── Commits (uma só escrita por ação; sem storm de re-render no drag) ───────
  const commitElements = (nextElements) => {
    if (setElements) setElements(nextElements);
    if (onUpdate) onUpdate(nextElements);
  };
  const patchService = (id, patch) => { if (onUpdateService) onUpdateService(id, patch); };

  // Coloca elementos novos (x/y nulos) num degrau dentro da pedra.
  const resolveElementPosition = (element, index) => {
    if (element.x != null && element.y != null) return element;
    const offset = 4 + index * 6;
    return {
      ...element,
      x: clamp(offset, 0, Math.max(0, (widthCm || 0) - (element.widthCm || 1))),
      y: clamp(offset, 0, Math.max(0, (heightCm || 0) - (element.heightCm || 1))),
    };
  };

  const updateElement = (id, updater) => {
    const nextElements = elements.map((element) => {
      if (element.id !== id) return element;
      const updated = updater(element);
      const maxX = Math.max(0, (widthCm || 0) - (updated.widthCm || 1));
      const maxY = Math.max(0, (heightCm || 0) - (updated.heightCm || 1));
      return {
        ...updated,
        x: clamp(updated.x ?? element.x ?? 0, 0, maxX),
        y: clamp(updated.y ?? element.y ?? 0, 0, maxY),
      };
    });
    commitElements(nextElements);
  };

  const updateServiceDrawing = (id, updater) => {
    const current = services.find((s) => s.id === id);
    if (!current) return;
    patchService(id, updater(current));
  };

  // Tecla R: gira o ELEMENTO ou SERVIÇO selecionado em 90°.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'r' && e.key !== 'R') return;
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'select' || tag === 'textarea' || e.target?.isContentEditable) return;
      if (!selectedObject) return;
      const rot90 = (o) => ({ ...o, rotation: ((Number(o.rotation) || 0) + 90) % 360 });
      e.preventDefault();
      if (selectedObject.kind === 'service') updateServiceDrawing(selectedObject.id, rot90);
      else if (selectedObject.kind === 'element') updateElement(selectedObject.id, rot90);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedObject, services, elements]);

  const removeSelectedObject = () => {
    if (!selectedLayer) return;
    if (selectedLayer.kind === 'element') {
      commitElements(elements.filter((element) => element.id !== selectedLayer.id));
    } else if (onRemoveService) {
      onRemoveService(selectedLayer.id);
    }
    setSelectedObject(null);
  };

  const toggleVisibility = (event, layer) => {
    event.stopPropagation();
    if (layer.kind === 'element') {
      updateElement(layer.id, (element) => ({ ...element, visible: element.visible === false }));
    } else {
      updateServiceDrawing(layer.id, (drawing) => ({ ...drawing, visible: drawing.visible === false }));
    }
  };

  const toggleLock = (event, layer) => {
    event.stopPropagation();
    if (layer.kind === 'element') {
      updateElement(layer.id, (element) => ({ ...element, locked: !element.locked }));
    } else {
      updateServiceDrawing(layer.id, (drawing) => ({ ...drawing, locked: !drawing.locked }));
    }
  };

  const moveLayer = (event, layer, direction) => {
    event.stopPropagation();
    const ordered = [...layers];
    const index = ordered.findIndex((item) => item.id === layer.id && item.kind === layer.kind);
    if (index === -1) return;
    const swapIndex = direction === 'up' ? Math.min(ordered.length - 1, index + 1) : Math.max(0, index - 1);
    if (swapIndex === index) return;
    [ordered[index], ordered[swapIndex]] = [ordered[swapIndex], ordered[index]];
    const orderMap = new Map(ordered.map((item, itemIndex) => [`${item.kind}:${item.id}`, itemIndex]));
    commitElements(elements.map((element) => ({ ...element, zIndex: orderMap.get(`element:${element.id}`) ?? 0 })));
    services.forEach((drawing) => patchService(drawing.id, { zIndex: orderMap.get(`service:${drawing.id}`) ?? 0 }));
  };

  const getObjectReferencePrice = (layer) => {
    if (!layer) return 0;
    if (layer.kind === 'element') {
      // Cuba/cooktop não consomem pedra → referência 0 (só zonas molhada/seca calculam material).
      return elementReferenceValue(layer.object, getStonePrice(layer.object.stone_id || defaultStoneId));
    }
    // Serviço: a instância carrega as próprias medidas/pedra.
    return serviceReferenceValue(layer.object.serviceKey, layer.object, getStonePrice(layer.object.stone_id || defaultStoneId));
  };

  // ── Render de formas (Konva) ───────────────────────────────────────────────
  const renderElementShape = (element, isSelected) => {
    const config = ELEMENT_CONFIG[element.type] || { accent: '#64748b', fill: 'rgba(226,232,240,0.95)' };
    const w = cmToPx(element.widthCm || 1);
    const h = cmToPx(element.heightCm || 1);
    const cornerRadius = element.type === 'areaMolhada' || element.type === 'areaSeca' ? 0 : 10;
    const stroke = isSelected ? '#059669' : config.accent;
    const strokeWidth = isSelected ? 3 : 2;

    const detail = [];
    if (element.type === 'cuba') {
      const ix = w * 0.16, iy = h * 0.15;
      detail.push(<Rect key="basin" x={ix} y={iy} width={w - ix * 2} height={h - iy * 2} cornerRadius={6} stroke="#f87171" strokeWidth={2} fill="rgba(241,245,249,0.9)" />);
      detail.push(<Circle key="drain" x={w / 2} y={h / 2} radius={Math.max(3, w * 0.05)} stroke="#ef4444" strokeWidth={2} fill="#cbd5e1" />);
    } else if (element.type === 'cooktop') {
      detail.push(<Rect key="top" x={w * 0.08} y={h * 0.08} width={w * 0.84} height={h * 0.84} cornerRadius={6} fill="#0f172a" />);
      [[0.3, 0.32], [0.7, 0.32], [0.3, 0.68], [0.7, 0.68]].forEach(([fx, fy], i) => {
        detail.push(<Circle key={`b${i}`} x={w * fx} y={h * fy} radius={Math.max(4, Math.min(w, h) * 0.1)} stroke="#94a3b8" strokeWidth={2} />);
      });
    } else if (element.type === 'areaMolhada' || element.type === 'areaSeca') {
      const step = Math.max(8, pxPerCm * 4);
      for (let p = -h; p < w; p += step) {
        detail.push(<Line key={`hatch${p}`} points={[p, h, p + h, 0]} stroke={`${config.accent}55`} strokeWidth={1} />);
      }
    }

    return (
      <Group
        key={element.id}
        x={originX + cmToPx(element.x || 0)}
        y={originY + cmToPx(element.y || 0)}
        rotation={element.rotation || 0}
        draggable={!element.locked}
        clip={element.type === 'areaMolhada' || element.type === 'areaSeca' ? { x: 0, y: 0, width: w, height: h } : undefined}
        dragBoundFunc={(pos) => ({
          x: clamp(pos.x, originX, originX + Math.max(0, stoneW - w)),
          y: clamp(pos.y, originY, originY + Math.max(0, stoneH - h)),
        })}
        onMouseDown={(e) => { e.cancelBubble = true; setSelectedObject({ id: element.id, kind: 'element' }); }}
        onTap={() => setSelectedObject({ id: element.id, kind: 'element' })}
        onDragEnd={(e) => {
          const xCm = (e.target.x() - originX) / pxPerCm;
          const yCm = (e.target.y() - originY) / pxPerCm;
          updateElement(element.id, (el) => ({ ...el, x: xCm, y: yCm }));
        }}
      >
        <Rect width={w} height={h} cornerRadius={cornerRadius} fill={config.fill} stroke={stroke} strokeWidth={strokeWidth} />
        {detail}
      </Group>
    );
  };

  const renderServiceShape = (drawing, isSelected) => {
    if (drawing.visible === false) return null;
    const config = SERVICE_CONFIG[drawing.serviceKey] || { accent: '#64748b' };
    const size = getServiceDrawingSize(drawing.serviceKey, drawing);
    const w = cmToPx(size.widthCm);
    const h = Math.max(14, cmToPx(size.heightCm));
    const stroke = isSelected ? '#059669' : config.accent;

    const detail = [];

    if (drawing.serviceKey === 'filete') {
      // Linhas horizontais paralelas representando relevo
      const lineCount = Math.max(2, Math.ceil(h / 6));
      for (let i = 0; i < lineCount; i += 1) {
        const y = (h / (lineCount + 1)) * (i + 1);
        detail.push(<Line key={`fl${i}`} points={[w * 0.1, y, w * 0.9, y]} stroke={config.accent} strokeWidth={1.5} />);
      }
    } else if (drawing.serviceKey === 'tira') {
      // Padrão de trama (linhas cruzadas)
      const step = Math.max(4, Math.min(w, h) * 0.15);
      for (let x = 0; x < w; x += step) {
        detail.push(<Line key={`t${x}`} points={[x, 0, x + h, h]} stroke={config.accent} strokeWidth={1} opacity={0.6} />);
      }
      for (let x = 0; x < w; x += step) {
        detail.push(<Line key={`tr${x}`} points={[x, h, x + h, 0]} stroke={config.accent} strokeWidth={1} opacity={0.6} />);
      }
    } else if (drawing.serviceKey === 'borda') {
      // Padrão depende do tipo de borda
      const tipo = drawing.tipo || 'reta';
      if (tipo === 'reta') {
        detail.push(<Line key="straight" points={[0, h / 2, w, h / 2]} stroke={config.accent} strokeWidth={2} />);
      } else if (tipo === 'boleada') {
        // Arco representando boleado
        const points = [];
        for (let i = 0; i <= 20; i += 1) {
          const x = (w / 20) * i;
          const y = h / 2 - Math.cos((i / 20) * Math.PI) * (h * 0.35);
          points.push(x, y);
        }
        detail.push(<Line key="curved" points={points} stroke={config.accent} strokeWidth={2} lineCap="round" />);
      } else if (tipo === 'meia-esquadria') {
        detail.push(<Line key="diagonal" points={[0, h * 0.2, w, h * 0.8]} stroke={config.accent} strokeWidth={2} />);
      } else if (tipo === 'chanfro') {
        detail.push(<Line key="ch1" points={[w * 0.2, h * 0.1, w * 0.8, h * 0.5]} stroke={config.accent} strokeWidth={1.5} />);
        detail.push(<Line key="ch2" points={[w * 0.2, h * 0.9, w * 0.8, h * 0.5]} stroke={config.accent} strokeWidth={1.5} />);
      }
    } else if (drawing.serviceKey === 'frontao') {
      // Triângulo representando frontão/teto
      detail.push(<Line key="f1" points={[w / 2, h * 0.1, w * 0.1, h * 0.9]} stroke={config.accent} strokeWidth={2} />);
      detail.push(<Line key="f2" points={[w / 2, h * 0.1, w * 0.9, h * 0.9]} stroke={config.accent} strokeWidth={2} />);
      detail.push(<Line key="f3" points={[w * 0.1, h * 0.9, w * 0.9, h * 0.9]} stroke={config.accent} strokeWidth={2} />);
    } else if (drawing.serviceKey === 'saia') {
      // Linhas horizontais com padrão ondulado inferior
      for (let i = 0; i < 3; i += 1) {
        const y = (h / 4) + (i * h * 0.25);
        detail.push(<Line key={`s${i}`} points={[w * 0.1, y, w * 0.9, y]} stroke={config.accent} strokeWidth={1.5} />);
      }
    } else if (drawing.serviceKey === 'rodapia') {
      // Linhas no rodapé, representando a altura
      const lineCount = Math.max(2, Math.ceil(h / 5));
      for (let i = 0; i < lineCount; i += 1) {
        const y = (h / (lineCount + 1)) * (i + 1);
        detail.push(<Line key={`r${i}`} points={[w * 0.05, y, w * 0.95, y]} stroke={config.accent} strokeWidth={1} />);
      }
    } else if (drawing.serviceKey === 'rebaixoItaliano') {
      // Retângulo interno representando o rebaixo
      const pad = Math.max(3, w * 0.15);
      detail.push(<Rect key="rebaixo" x={pad} y={pad} width={w - pad * 2} height={h - pad * 2} stroke={config.accent} strokeWidth={1.5} fill="none" />);
      // Linhas de sombra para efeito 3D
      detail.push(<Line key="shadow1" points={[pad, pad, w - pad, pad]} stroke={config.accent} strokeWidth={1} opacity={0.5} />);
    } else if (drawing.serviceKey === 'furos') {
      const qty = Math.max(1, Number(drawing.quantidade || 1));
      for (let i = 0; i < qty; i += 1) {
        detail.push(<Circle key={`f${i}`} x={(w / (qty + 1)) * (i + 1)} y={h / 2} radius={Math.max(3, h * 0.22)} stroke={config.accent} strokeWidth={2} fill="#fff" />);
      }
    } else if (drawing.serviceKey === 'recorteCanto') {
      detail.push(<Line key="cut" points={[0, h, w, 0]} stroke={config.accent} strokeWidth={2} />);
    }

    return (
      <Group
        key={drawing.id}
        x={originX + cmToPx(drawing.x || 0)}
        y={originY + cmToPx(drawing.y || 0)}
        rotation={drawing.rotation || 0}
        draggable={!drawing.locked}
        dragBoundFunc={(pos) => ({
          x: clamp(pos.x, -240, stageWidth - 20),
          y: clamp(pos.y, 0, stageHeight - 20),
        })}
        onMouseDown={(e) => { e.cancelBubble = true; setSelectedObject({ id: drawing.id, kind: 'service' }); }}
        onTap={() => setSelectedObject({ id: drawing.id, kind: 'service' })}
        onDragEnd={(e) => {
          const xCm = (e.target.x() - originX) / pxPerCm;
          const yCm = (e.target.y() - originY) / pxPerCm;
          updateServiceDrawing(drawing.id, (d) => ({ ...d, x: xCm, y: yCm }));
        }}
      >
        <Rect width={w} height={h} cornerRadius={4} fill="rgba(255,255,255,0.92)" stroke={stroke} strokeWidth={2} />
        {detail}
      </Group>
    );
  };

  // ── Grelha da pedra ────────────────────────────────────────────────────────
  const gridLines = useMemo(() => {
    if (!showGrid || !stoneW || !stoneH) return [];
    const step = cmToPx(gridSize);
    const lines = [];
    for (let x = 0; x <= stoneW; x += step) {
      lines.push(<Line key={`gx${x}`} points={[originX + x, originY, originX + x, originY + stoneH]} stroke="#e2e8f0" strokeWidth={1} />);
    }
    for (let y = 0; y <= stoneH; y += step) {
      lines.push(<Line key={`gy${y}`} points={[originX, originY + y, originX + stoneW, originY + y]} stroke="#e2e8f0" strokeWidth={1} />);
    }
    return lines;
  }, [showGrid, gridSize, stoneW, stoneH, pxPerCm]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <button onClick={() => setScale((c) => Math.max(0.5, c - 0.1))} className="rounded-lg bg-surface-muted p-2 text-foreground hover:bg-border" title="Zoom Out"><ZoomOut size={18} /></button>
          <button onClick={() => setScale((c) => Math.min(2, c + 0.1))} className="rounded-lg bg-surface-muted p-2 text-foreground hover:bg-border" title="Zoom In"><ZoomIn size={18} /></button>
          <button onClick={() => setScale(1)} className="rounded-lg bg-surface-muted p-2 text-foreground hover:bg-border" title="Reset Zoom"><Maximize2 size={18} /></button>
          <div className="mx-1 h-6 w-px bg-border" />
          <button onClick={() => setShowGrid((c) => !c)} className={`rounded-lg p-2 transition-all ${showGrid ? 'bg-accent/15 text-accent' : 'bg-surface-muted text-muted-foreground hover:bg-border'}`} title="Toggle Grid"><Grid3X3 size={18} /></button>
          {showGrid && (
            <select value={gridSize} onChange={(e) => setGridSize(parseFloat(e.target.value))} className="rounded-lg bg-surface-muted px-2 py-2 text-sm font-medium outline-none">
              <option value={1}>1cm</option>
              <option value={5}>5cm</option>
              <option value={10}>10cm</option>
            </select>
          )}
        </div>

        {selectedLayer && (
          <div className="flex items-center gap-2">
            {selectedLayer.kind === 'service' && (
              <button
                onClick={() => updateServiceDrawing(selectedLayer.id, (drawing) => ({ ...drawing, rotation: ((drawing.rotation || 0) + 90) % 360 }))}
                className="rounded-lg bg-surface-muted p-2 text-foreground hover:bg-border"
                title="Girar Serviço"
              >
                <RotateCw size={18} />
              </button>
            )}
            <button onClick={removeSelectedObject} className="rounded-lg bg-destructive/10 p-2 text-destructive hover:bg-destructive/20" title="Excluir">
              <Trash2 size={18} />
            </button>
          </div>
        )}
      </div>

      {selectedLayer && (
        <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold">{selectedLayer.label}</p>
              <p className="text-xs text-muted-foreground">
                {selectedLayer.kind === 'service'
                  ? 'Serviço técnico livre: pode girar, mover e sair para fora da pedra.'
                  : 'Elemento vinculado à pedra (move-se dentro dos limites dela).'}
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl" style={{ backgroundColor: selectedLayer.accent }} />
          </div>

          {selectedLayer.kind === 'element' && (
            <>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">{ELEMENT_CONFIG[selectedLayer.object.type]?.widthLabel || 'Largura'} (cm)</label>
                  <input type="number" min="1" value={selectedLayer.object.widthCm || 1} onChange={(e) => updateElement(selectedLayer.id, (el) => ({ ...el, widthCm: Math.max(1, Number(e.target.value) || 1) }))} className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2.5 text-sm font-medium outline-none focus:ring-2 focus:ring-accent/30" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">{ELEMENT_CONFIG[selectedLayer.object.type]?.heightLabel || 'Altura'} (cm)</label>
                  <input type="number" min="1" value={selectedLayer.object.heightCm || 1} onChange={(e) => updateElement(selectedLayer.id, (el) => ({ ...el, heightCm: Math.max(1, Number(e.target.value) || 1) }))} className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2.5 text-sm font-medium outline-none focus:ring-2 focus:ring-accent/30" />
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Pedra Vinculada</label>
                  <select value={selectedLayer.object.stone_id || ''} onChange={(e) => updateElement(selectedLayer.id, (el) => ({ ...el, stone_id: e.target.value }))} className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2.5 text-sm font-medium outline-none focus:ring-2 focus:ring-accent/30">
                    <option value="">Sem pedra</option>
                    {stones.map((stone) => <option key={stone.id} value={stone.id}>{stone.name}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Valor Manual (R$)</label>
                  <input type="number" min="0" value={selectedLayer.object.price || ''} onChange={(e) => updateElement(selectedLayer.id, (el) => ({ ...el, price: e.target.value }))} className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2.5 text-sm font-medium outline-none focus:ring-2 focus:ring-accent/30" />
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Rotação (graus)</label>
                  <input type="number" value={selectedLayer.object.rotation || 0} onChange={(e) => updateElement(selectedLayer.id, (el) => ({ ...el, rotation: Number(e.target.value) || 0 }))} className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2.5 text-sm font-medium outline-none focus:ring-2 focus:ring-accent/30" />
                </div>
                <p className="flex items-end text-xs text-muted-foreground">Selecione no desenho e tecle <kbd className="mx-1 rounded border border-border bg-surface px-1.5 py-0.5 font-semibold">R</kbd> para girar 90°.</p>
              </div>

              {(selectedLayer.object.type === 'areaMolhada' || selectedLayer.object.type === 'areaSeca') && (
                <div className="mt-3 space-y-1">
                  <label className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Desnível Entre Áreas (cm)</label>
                  <input type="number" min="0" value={selectedLayer.object.desnivelCm ?? 4} onChange={(e) => updateElement(selectedLayer.id, (el) => ({ ...el, desnivelCm: Math.max(0, Number(e.target.value) || 0) }))} className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2.5 text-sm font-medium outline-none focus:ring-2 focus:ring-accent/30" />
                </div>
              )}
            </>
          )}

          {selectedLayer.kind === 'service' && (() => {
            const svc = selectedLayer.object;
            const bp = SERVICE_BLUEPRINT[svc.serviceKey] || { fields: [] };
            const inputCls = 'w-full rounded-lg border border-border bg-surface-muted px-3 py-2.5 text-sm font-medium outline-none focus:ring-2 focus:ring-accent/30';
            const tipoOptions = svc.serviceKey === 'furos'
              ? [['torneira', 'Torneira'], ['valvula', 'Válvula']]
              : [['reta', 'Reta'], ['boleada', 'Boleada'], ['meia-esquadria', 'Meia Esquadria'], ['chanfro', 'Chanfro']];
            return (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {bp.fields.map((field) => field === 'tipo' ? (
                    <div key={field} className="space-y-1">
                      <label className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Tipo</label>
                      <select value={svc.tipo || tipoOptions[0][0]} onChange={(e) => updateServiceDrawing(svc.id, (d) => ({ ...d, tipo: e.target.value }))} className={inputCls}>
                        {tipoOptions.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </div>
                  ) : (
                    <div key={field} className="space-y-1">
                      <label className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">{FIELD_LABEL[field]}</label>
                      <input type="number" min="0" value={svc[field] ?? 0} onChange={(e) => updateServiceDrawing(svc.id, (d) => ({ ...d, [field]: field === 'quantidade' ? (parseInt(e.target.value, 10) || 0) : (parseFloat(e.target.value) || 0) }))} className={inputCls} />
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Pedra Vinculada</label>
                    <select value={svc.stone_id || ''} onChange={(e) => updateServiceDrawing(svc.id, (d) => ({ ...d, stone_id: e.target.value }))} className={inputCls}>
                      <option value="">Sem pedra</option>
                      {stones.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Valor Manual (R$)</label>
                    <input type="number" min="0" value={svc.price ?? ''} onChange={(e) => updateServiceDrawing(svc.id, (d) => ({ ...d, price: e.target.value }))} className={inputCls} placeholder="auto pela pedra/medida" />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Rotação (graus)</label>
                    <input type="number" value={svc.rotation || 0} onChange={(e) => updateServiceDrawing(svc.id, (d) => ({ ...d, rotation: Number(e.target.value) || 0 }))} className={inputCls} />
                  </div>
                  <p className="flex items-end text-xs text-muted-foreground">Selecione no desenho e tecle <kbd className="mx-1 rounded border border-border bg-surface px-1.5 py-0.5 font-semibold">R</kbd> para girar 90°.</p>
                </div>
              </div>
            );
          })()}

          {(() => {
            const nonStone = selectedLayer.kind === 'element'
              && selectedLayer.object.type !== 'areaMolhada' && selectedLayer.object.type !== 'areaSeca';
            return (
              <div className="mt-3 rounded-lg border border-border bg-surface-muted p-3">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">{nonStone ? 'Item avulso (sem pedra)' : 'Valor de referência'}</p>
                <p className="mt-1 text-sm font-semibold">{formatCurrency(getObjectReferencePrice(selectedLayer))}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {nonStone
                    ? 'Cuba e cooktop são recortes/acessórios — não consomem pedra. Defina o valor manual se quiser cobrar a mão de obra.'
                    : 'O orçamento usa o valor manual; se vazio, usa este valor automático.'}
                </p>
              </div>
            );
          })()}
        </div>
      )}

      <div className="rounded-xl border-2 border-border bg-surface-muted p-4">
        {widthCm && heightCm ? (
          <div className="overflow-auto rounded-xl border border-border bg-white">
            <Stage
              ref={stageRef}
              width={stageWidth}
              height={stageHeight}
              onMouseDown={(e) => { if (e.target === e.target.getStage()) setSelectedObject(null); }}
            >
              <Layer>
                {/* Pedra-mãe */}
                <Rect x={originX} y={originY} width={stoneW} height={stoneH} fill="#f8fafc" stroke="#1e293b" strokeWidth={2} />
                {gridLines}
                {/* Cotas */}
                <Text x={originX} y={originY - 22} width={stoneW} align="center" text={`${widthCm} cm`} fontSize={12} fontStyle="bold" fill="#475569" />
                <Text x={originX - 70} y={originY + stoneH / 2 - 8} width={64} align="right" text={`${heightCm} cm`} fontSize={12} fontStyle="bold" fill="#475569" />

                {/* Camadas por ordem de z */}
                {layers.map((layer) =>
                  layer.kind === 'element'
                    ? renderElementShape(resolveElementPosition(layer.object, layers.indexOf(layer)), selectedLayer?.kind === 'element' && selectedLayer.id === layer.id)
                    : renderServiceShape(layer.object, selectedLayer?.kind === 'service' && selectedLayer.id === layer.id),
                )}
              </Layer>
            </Stage>
          </div>
        ) : (
          <div className="flex h-full min-h-[260px] items-center justify-center rounded-xl border border-dashed border-border bg-surface-muted px-6 text-center">
            <div>
              <p className="text-sm font-semibold">Informe a largura e a altura da peça</p>
              <p className="mt-1 text-xs text-muted-foreground">O desenho técnico é liberado assim que a pedra principal tiver medidas.</p>
            </div>
          </div>
        )}
      </div>

      {layers.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-4">
          <h4 className="mb-3 text-sm font-bold">Camadas</h4>
          <div className="space-y-2">
            {[...layers].reverse().map((layer) => (
              <div key={`${layer.kind}-${layer.id}`} className={`flex items-center justify-between rounded-xl border p-3 transition-all ${selectedLayer?.id === layer.id && selectedLayer?.kind === layer.kind ? 'border-accent bg-accent/10' : 'border-border bg-surface-muted'}`} onClick={() => setSelectedObject({ id: layer.id, kind: layer.kind })}>
                <div className="flex items-center gap-3">
                  <div className="flex flex-col gap-1">
                    <button onClick={(e) => moveLayer(e, layer, 'up')} className="rounded p-0.5 text-muted-foreground hover:bg-border" title="Mover para cima"><ArrowUp size={12} /></button>
                    <button onClick={(e) => moveLayer(e, layer, 'down')} className="rounded p-0.5 text-muted-foreground hover:bg-border" title="Mover para baixo"><ArrowDown size={12} /></button>
                  </div>
                  <div className="h-4 w-4" style={{ backgroundColor: layer.accent, borderRadius: layer.kind === 'element' && (layer.object.type === 'areaMolhada' || layer.object.type === 'areaSeca') ? 0 : 6 }} />
                  <div>
                    <span className="block text-sm font-semibold">{layer.label}</span>
                    <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{layer.kind === 'service' ? 'Serviço livre' : 'Elemento da pedra'}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={(e) => toggleLock(e, layer)} className="rounded-lg p-1.5 text-muted-foreground hover:bg-border" title={layer.object.locked ? 'Desbloquear' : 'Bloquear'}>
                    {layer.object.locked ? <Lock size={14} /> : <Unlock size={14} />}
                  </button>
                  <button onClick={(e) => toggleVisibility(e, layer)} className="rounded-lg p-1.5 text-muted-foreground hover:bg-border" title={layer.object.visible === false ? 'Mostrar' : 'Ocultar'}>
                    {layer.object.visible !== false ? <Eye size={14} /> : <EyeOff size={14} />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

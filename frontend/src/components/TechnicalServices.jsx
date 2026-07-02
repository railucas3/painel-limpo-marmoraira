import React from 'react';
import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';
import { SERVICE_BLUEPRINT, SERVICE_KEYS, serviceAccent } from '../utils/services';
import { serviceReferenceValue, effectivePrice } from '../utils/pricing';

const ELEMENT_PRESETS = {
  cuba: { widthCm: 50, heightCm: 40 },
  cooktop: { widthCm: 60, heightCm: 40 },
  areaMolhada: { widthCm: 80, heightCm: 50, desnivelCm: 4 },
  areaSeca: { widthCm: 80, heightCm: 50, desnivelCm: 4 },
};

// Legenda de cores dos elementos (espelha o canvas técnico e o PDF).
const ELEMENT_BUTTONS = [
  { type: 'cuba', label: 'Cuba', hint: 'Embutir / sobrepor', cls: 'border-rose-300/50 bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/15' },
  { type: 'cooktop', label: 'Cooktop', hint: 'Largura × profundidade', cls: 'border-emerald-300/50 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/15' },
  { type: 'areaMolhada', label: 'Área Molhada', hint: 'Quadrada, no esquadro', cls: 'border-blue-300/50 bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-500/15' },
  { type: 'areaSeca', label: 'Área Seca', hint: 'Quadrada, no esquadro', cls: 'border-amber-300/50 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/15' },
];

const FIELD_LABEL = { comprimento: 'Comprimento (cm)', altura: 'Altura (cm)', quantidade: 'Quantidade' };
const inputCls = 'w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm font-medium outline-none focus:ring-2 focus:ring-accent/30';
const brl = (v) => `R$ ${Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

export default function TechnicalServices({ onAddElement, currentItem, stones = [], onAddService, onUpdateService, onRemoveService }) {
  const [expanded, setExpanded] = React.useState({});
  if (!currentItem) return null;

  const services = currentItem.services || [];
  const getStonePrice = (stoneId) => Number(stones.find((s) => `${s.id}` === `${stoneId}`)?.price || 0);

  const addElement = (type) => {
    const preset = ELEMENT_PRESETS[type] || { widthCm: 50, heightCm: 50, desnivelCm: 0 };
    onAddElement({
      id: Date.now(),
      type,
      widthCm: preset.widthCm,
      heightCm: preset.heightCm,
      visible: true,
      locked: false,
      x: null,
      y: null,
      price: '',
      stone_id: currentItem.stone_id || '',
      desnivelCm: preset.desnivelCm,
    });
  };

  const toggle = (id) => setExpanded((p) => ({ ...p, [id]: !p[id] }));

  const renderField = (svc, field) => {
    if (field === 'tipo') {
      const options = svc.serviceKey === 'furos'
        ? [{ value: 'torneira', label: 'Torneira' }, { value: 'valvula', label: 'Válvula' }]
        : [
            { value: 'reta', label: 'Reta' },
            { value: 'boleada', label: 'Boleada' },
            { value: 'meia-esquadria', label: 'Meia Esquadria' },
            { value: 'chanfro', label: 'Chanfro' },
          ];
      return (
        <div className="space-y-1">
          <label className="text-xs font-semibold uppercase text-muted-foreground">Tipo</label>
          <select value={svc.tipo || options[0].value} onChange={(e) => onUpdateService(svc.id, { tipo: e.target.value })} className={inputCls}>
            {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      );
    }
    return (
      <div className="space-y-1">
        <label className="text-xs font-semibold uppercase text-muted-foreground">{FIELD_LABEL[field]}</label>
        <input
          type="number"
          min="0"
          value={svc[field] ?? 0}
          onChange={(e) => onUpdateService(svc.id, { [field]: field === 'quantidade' ? (parseInt(e.target.value, 10) || 0) : (parseFloat(e.target.value) || 0) })}
          className={inputCls}
        />
      </div>
    );
  };

  const typeCounts = {};

  return (
    <div className="space-y-6">
      {/* Elementos */}
      <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
        <h3 className="text-lg font-bold">Elementos do Desenho</h3>
        <div className="grid grid-cols-2 gap-3">
          {ELEMENT_BUTTONS.map((el) => (
            <button key={el.type} onClick={() => addElement(el.type)} className={`rounded-xl border p-4 text-left transition-all ${el.cls}`}>
              <span className="block text-sm font-semibold">{el.label}</span>
              <span className="text-xs opacity-80">{el.hint}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Serviços técnicos (instâncias) */}
      <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
        <div>
          <h3 className="text-lg font-bold">Serviços Técnicos</h3>
          <p className="text-sm text-muted-foreground">
            Clique para adicionar — pode incluir <strong>vários do mesmo tipo</strong>. Cada serviço tem pedra, medidas, valor, posição e rotação próprios.
          </p>
        </div>

        {/* Botões de adicionar (um por tipo) */}
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {SERVICE_KEYS.map((key) => (
            <button
              key={key}
              onClick={() => onAddService(key)}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-border bg-surface-muted px-3 py-2.5 text-xs font-semibold transition-all hover:border-accent/40 hover:bg-accent/10"
              title={`Adicionar ${SERVICE_BLUEPRINT[key].label}`}
            >
              <Plus size={13} /> {SERVICE_BLUEPRINT[key].label}
            </button>
          ))}
        </div>

        {/* Lista de instâncias */}
        <div className="space-y-3">
          {services.length === 0 && (
            <div className="rounded-xl border border-dashed border-border bg-surface-muted px-5 py-6 text-center">
              <p className="text-sm font-semibold">Nenhum serviço adicionado</p>
              <p className="mt-1 text-xs text-muted-foreground">Clique num serviço acima. Eles aparecem no desenho 2D, onde pode mover, girar (tecla R) e ajustar.</p>
            </div>
          )}

          {services.map((svc) => {
            const bp = SERVICE_BLUEPRINT[svc.serviceKey] || { label: 'Serviço', fields: [] };
            typeCounts[svc.serviceKey] = (typeCounts[svc.serviceKey] || 0) + 1;
            const n = typeCounts[svc.serviceKey];
            const ref = serviceReferenceValue(svc.serviceKey, svc, getStonePrice(svc.stone_id));
            const open = expanded[svc.id];
            return (
              <div key={svc.id} className="overflow-hidden rounded-xl border border-border">
                <button onClick={() => toggle(svc.id)} className="flex w-full items-center justify-between gap-3 bg-surface-muted p-4 transition-all hover:bg-surface-muted/70">
                  <div className="flex items-center gap-3 text-left">
                    <span className="size-2.5 rounded-full" style={{ backgroundColor: serviceAccent(svc.serviceKey) }} />
                    <div>
                      <span className="block font-semibold">{bp.label} {n}</span>
                      <span className="text-xs text-muted-foreground">Valor: {brl(effectivePrice(svc.price, ref))}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={(e) => { e.stopPropagation(); onRemoveService(svc.id); }}
                      className="rounded-lg p-2 text-destructive hover:bg-destructive/10"
                      title="Remover serviço"
                    >
                      <Trash2 size={16} />
                    </button>
                    {open ? <ChevronUp size={18} className="text-muted-foreground" /> : <ChevronDown size={18} className="text-muted-foreground" />}
                  </div>
                </button>

                {open && (
                  <div className="space-y-4 border-t border-border bg-card p-4">
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {bp.fields.map((field) => <div key={field}>{renderField(svc, field)}</div>)}
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold uppercase text-muted-foreground">Pedra vinculada</label>
                        <select value={svc.stone_id || ''} onChange={(e) => onUpdateService(svc.id, { stone_id: e.target.value })} className={inputCls}>
                          <option value="">Sem pedra</option>
                          {stones.map((stone) => <option key={stone.id} value={stone.id}>{stone.name}</option>)}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-semibold uppercase text-muted-foreground">Valor manual (R$)</label>
                        <input type="number" min="0" value={svc.price ?? ''} onChange={(e) => onUpdateService(svc.id, { price: e.target.value })} className={inputCls} placeholder="auto pela pedra/medida" />
                      </div>
                    </div>

                    <div className="rounded-lg border border-border bg-surface-muted p-3">
                      <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Valor automático (referência)</p>
                      <p className="mt-1 text-sm font-semibold">{brl(ref)}</p>
                      <p className="mt-1 text-xs text-muted-foreground">Calculado pela pedra e medidas. Preencha o valor manual acima para sobrepor.</p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

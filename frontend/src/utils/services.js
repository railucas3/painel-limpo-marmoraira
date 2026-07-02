/**
 * Modelo único de SERVIÇOS técnicos (filete, borda, frontão, saia, rodapé,
 * rebaixo, furos, recorte). Cada serviço é uma INSTÂNCIA autônoma — com pedra,
 * medidas, valor, posição e rotação próprios — guardada no array `item.services`.
 * Isto permite vários do mesmo tipo (vários filetes, várias bordas, etc.).
 *
 * Compartilhado por TechnicalCanvas (2D), TechnicalServices (painel),
 * StonePieceFigure (desenho), QuoteManager (totais) e o pricing.
 */

export const SERVICE_BLUEPRINT = {
  filete: { label: 'Filete', accent: '#10b981', fields: ['comprimento', 'altura'], defaults: { comprimento: 100, altura: 3 } },
  tira: { label: 'Tira', accent: '#14b8a6', fields: ['comprimento', 'altura'], defaults: { comprimento: 100, altura: 4 } },
  borda: { label: 'Borda', accent: '#8b5cf6', fields: ['comprimento', 'tipo'], defaults: { comprimento: 80, tipo: 'reta' } },
  frontao: { label: 'Frontão', accent: '#2563eb', fields: ['comprimento', 'altura'], defaults: { comprimento: 80, altura: 10 } },
  saia: { label: 'Saia', accent: '#f59e0b', fields: ['comprimento', 'altura'], defaults: { comprimento: 80, altura: 10 } },
  rodapia: { label: 'Rodapé', accent: '#06b6d4', fields: ['comprimento', 'altura'], defaults: { comprimento: 80, altura: 7 } },
  rebaixoItaliano: { label: 'Rebaixo Italiano', accent: '#475569', fields: ['comprimento'], defaults: { comprimento: 60 } },
  furos: { label: 'Furos', accent: '#ef4444', fields: ['quantidade', 'tipo'], defaults: { quantidade: 1, tipo: 'torneira' } },
  recorteCanto: { label: 'Recorte de Canto', accent: '#f97316', fields: ['quantidade'], defaults: { quantidade: 1 } },
};

export const SERVICE_KEYS = Object.keys(SERVICE_BLUEPRINT);

export const serviceLabel = (key) => SERVICE_BLUEPRINT[key]?.label || 'Serviço';
export const serviceAccent = (key) => SERVICE_BLUEPRINT[key]?.accent || '#64748b';

export function createServiceInstance(serviceKey, stoneId = '', count = 0) {
  const bp = SERVICE_BLUEPRINT[serviceKey] || { defaults: {} };
  return {
    id: `svc-${serviceKey}-${Date.now()}-${Math.round(Math.random() * 1e4)}`,
    serviceKey,
    stone_id: stoneId || '',
    price: '',
    comprimento: 0,
    altura: 0,
    quantidade: 1,
    tipo: 'reta',
    ...bp.defaults,
    x: 8 + count * 6,
    y: 8 + count * 6,
    rotation: 0,
    visible: true,
    locked: false,
    zIndex: 100 + count,
  };
}

// Tamanho do desenho do serviço em cm (espelha canvas + StonePieceFigure + PDF).
export function serviceSizeCm(serviceKey, svc) {
  switch (serviceKey) {
    case 'filete':
      return { widthCm: Number(svc?.comprimento || 60), heightCm: Number(svc?.altura || 3) };
    case 'tira':
      return { widthCm: Number(svc?.comprimento || 100), heightCm: Number(svc?.altura || 4) };
    case 'borda':
      return { widthCm: Number(svc?.comprimento || 80), heightCm: 6 };
    case 'frontao':
    case 'saia':
      return { widthCm: Number(svc?.comprimento || 80), heightCm: Number(svc?.altura || 10) };
    case 'rodapia':
      return { widthCm: Number(svc?.comprimento || 80), heightCm: Number(svc?.altura || 7) };
    case 'rebaixoItaliano':
      return { widthCm: Number(svc?.comprimento || 60), heightCm: 5 };
    case 'furos':
      return { widthCm: Math.max(16, Number(svc?.quantidade || 1) * 10), heightCm: 14 };
    case 'recorteCanto':
      return { widthCm: 18, heightCm: 18 };
    default:
      return { widthCm: 20, heightCm: 20 };
  }
}

/**
 * Converte um item legado (technicalServices keyed + serviceDrawings) para o
 * array `services`. Garante que orçamentos antigos continuem a aparecer.
 */
export function migrateServices(item) {
  if (Array.isArray(item?.services) && item.services.length) return item.services;
  const ts = item?.technicalServices || {};
  const byKey = {};
  (item?.serviceDrawings || []).forEach((d) => { byKey[d.serviceKey] = d; });
  return Object.entries(ts)
    .filter(([, s]) => s?.enabled)
    .map(([key, s], i) => {
      const d = byKey[key] || {};
      return {
        id: d.id || `svc-${key}-legacy-${i}`,
        serviceKey: key,
        stone_id: s.stone_id || '',
        price: s.price ?? '',
        comprimento: s.comprimento ?? 0,
        altura: s.altura ?? 0,
        quantidade: s.quantidade ?? 1,
        tipo: s.tipo ?? 'reta',
        x: d.x ?? 8,
        y: d.y ?? 8,
        rotation: d.rotation ?? 0,
        visible: d.visible !== false,
        locked: !!d.locked,
        zIndex: d.zIndex ?? 100 + i,
      };
    });
}

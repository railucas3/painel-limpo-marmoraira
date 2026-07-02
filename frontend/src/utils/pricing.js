/**
 * Gémeo ESM de `backend/src/calc/pricing.cjs` — MANTER IDÊNTICO.
 *
 * REGRA: valor manual preenchido => usa manual; vazio ('' / null / undefined)
 * => usa o valor de referência. Manual "0" explícito é respeitado como 0.
 *
 * O total exibido na tela e o cabeçalho do PDF vêm daqui; o total guardado vem
 * do backend. Se divergirem, o orçamento mostra um número e guarda outro.
 */

export function effectivePrice(rawManual, referenceValue) {
  if (rawManual === '' || rawManual === null || rawManual === undefined) {
    return Number(referenceValue) || 0;
  }
  const n = Number(rawManual);
  return Number.isFinite(n) ? n : (Number(referenceValue) || 0);
}

// Só elementos de PEDRA (zonas molhada/seca da bancada) entram no cálculo de material.
// Cuba e cooktop são recortes/acessórios — não consomem pedra (referência 0; usa-se valor manual).
const STONE_ELEMENT_TYPES = new Set(['areaMolhada', 'areaSeca']);

export function elementReferenceValue(element, stonePricePerM2) {
  if (!STONE_ELEMENT_TYPES.has(element?.type)) return 0;
  const area = (Number(element?.widthCm || 0) * Number(element?.heightCm || 0)) / 10000;
  return area * Number(stonePricePerM2 || 0);
}

export function serviceReferenceValue(serviceKey, service, stonePricePerM2) {
  const pricePerM2 = Number(stonePricePerM2 || 0);
  const pricePerM = pricePerM2 / 100;
  switch (serviceKey) {
    case 'tira':
    case 'filete':
    case 'frontao':
    case 'saia':
    case 'rodapia':
      return ((Number(service?.altura || 0) * Number(service?.comprimento || 0)) / 10000) * pricePerM2;
    case 'borda':
    case 'rebaixoItaliano':
      return Number(service?.comprimento || 0) * pricePerM;
    case 'furos':
      return Number(service?.quantidade || 0) * 50;
    case 'recorteCanto':
      return Number(service?.quantidade || 0) * 100;
    default:
      return 0;
  }
}

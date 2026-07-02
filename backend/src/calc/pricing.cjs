/**
 * Núcleo de precificação de serviços técnicos e elementos.
 *
 * REGRA (decidida com o dono, 2026-06-08):
 *  - Se o "valor manual" estiver PREENCHIDO, usa-se o valor manual.
 *  - Se estiver VAZIO ('' / null / undefined), usa-se o "valor de referência"
 *    calculado a partir das medidas e do preço da pedra.
 *  - Um valor manual explícito de 0 (string "0") é respeitado como 0 (grátis),
 *    NÃO é tratado como vazio.
 *
 * IMPORTANTE: a cópia em `frontend/src/utils/pricing.js` deve ser mantida
 * IDÊNTICA a este ficheiro (o total na tela e o cabeçalho do PDF vêm do
 * frontend; o total guardado vem do backend — têm de bater).
 */

function effectivePrice(rawManual, referenceValue) {
  if (rawManual === '' || rawManual === null || rawManual === undefined) {
    return Number(referenceValue) || 0;
  }
  const n = Number(rawManual);
  return Number.isFinite(n) ? n : (Number(referenceValue) || 0);
}

// Só elementos de PEDRA (zonas molhada/seca da bancada) entram no cálculo de material.
// Cuba e cooktop são recortes/acessórios — não consomem pedra (referência 0; usa-se valor manual).
const STONE_ELEMENT_TYPES = new Set(['areaMolhada', 'areaSeca']);

function elementReferenceValue(element, stonePricePerM2) {
  if (!STONE_ELEMENT_TYPES.has(element && element.type)) return 0;
  const area = (Number(element?.widthCm || 0) * Number(element?.heightCm || 0)) / 10000;
  return area * Number(stonePricePerM2 || 0);
}

// Referência de um serviço técnico, conforme o tipo.
function serviceReferenceValue(serviceKey, service, stonePricePerM2) {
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

module.exports = { effectivePrice, elementReferenceValue, serviceReferenceValue };

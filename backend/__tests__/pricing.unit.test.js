/**
 * Testes unitários da regra de preço (valor manual vs valor de referência).
 * Fixam os números para impedir divergência silenciosa entre back e front.
 */
const { effectivePrice, elementReferenceValue, serviceReferenceValue } = require('../src/calc/pricing.cjs');

describe('effectivePrice — manual vs referência', () => {
  test('vazio ("") usa a referência', () => {
    expect(effectivePrice('', 140)).toBe(140);
  });
  test('null/undefined usam a referência', () => {
    expect(effectivePrice(null, 21)).toBe(21);
    expect(effectivePrice(undefined, 21)).toBe(21);
  });
  test('valor manual preenchido tem precedência', () => {
    expect(effectivePrice('120', 999)).toBe(120);
    expect(effectivePrice(50, 999)).toBe(50);
  });
  test('manual "0" explícito é respeitado (grátis), não vira referência', () => {
    expect(effectivePrice('0', 500)).toBe(0);
    expect(effectivePrice(0, 500)).toBe(0);
  });
  test('manual inválido (texto) cai na referência', () => {
    expect(effectivePrice('abc', 70)).toBe(70);
  });
});

describe('elementReferenceValue — só zonas de PEDRA (molhada/seca)', () => {
  test('área molhada 50×40 a R$700/m² = R$140', () => {
    expect(elementReferenceValue({ type: 'areaMolhada', widthCm: 50, heightCm: 40 }, 700)).toBeCloseTo(140, 2);
  });
  test('área seca 80×50 a R$1200/m² = R$480', () => {
    expect(elementReferenceValue({ type: 'areaSeca', widthCm: 80, heightCm: 50 }, 1200)).toBeCloseTo(480, 2);
  });
  test('cuba e cooktop NÃO consomem pedra (referência 0)', () => {
    expect(elementReferenceValue({ type: 'cuba', widthCm: 50, heightCm: 40 }, 700)).toBe(0);
    expect(elementReferenceValue({ type: 'cooktop', widthCm: 60, heightCm: 40 }, 700)).toBe(0);
  });
  test('zona de pedra sem preço (0) = 0', () => {
    expect(elementReferenceValue({ type: 'areaSeca', widthCm: 50, heightCm: 40 }, 0)).toBe(0);
  });
});

describe('serviceReferenceValue — por tipo de serviço', () => {
  test('filete/frontão/saia/rodapé: (altura×comp/10000)×preço/m²', () => {
    expect(serviceReferenceValue('filete', { altura: 3, comprimento: 200 }, 700)).toBeCloseTo(42, 2);
    expect(serviceReferenceValue('frontao', { altura: 10, comprimento: 100 }, 1200)).toBeCloseTo(120, 2);
  });
  test('borda/rebaixo: comprimento × (preço/m² ÷ 100)', () => {
    expect(serviceReferenceValue('borda', { comprimento: 250 }, 700)).toBeCloseTo(1750, 2);
    expect(serviceReferenceValue('rebaixoItaliano', { comprimento: 60 }, 1200)).toBeCloseTo(720, 2);
  });
  test('furos = qtd × 50; recorteCanto = qtd × 100', () => {
    expect(serviceReferenceValue('furos', { quantidade: 2 }, 700)).toBe(100);
    expect(serviceReferenceValue('recorteCanto', { quantidade: 3 }, 700)).toBe(300);
  });
  test('tipo desconhecido = 0', () => {
    expect(serviceReferenceValue('desconhecido', {}, 700)).toBe(0);
  });
});

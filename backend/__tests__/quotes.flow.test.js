/**
 * Teste de integração ponta-a-ponta do fluxo de orçamentos.
 *
 * Cobre todos os tipos de orçamento pedidos:
 *  - apenas com filete (peça-tira + serviço técnico filete)
 *  - uma pedra grande
 *  - apenas uma pedra (simples)
 *  - duas pedras (com layout consolidado)
 *  - combinação de medidas, materiais, acabamentos, elementos e serviços extras
 *
 * Valida: autenticação, cálculo de totais (fonte da verdade no backend),
 * persistência (quotes + quote_items + layout_data), reabertura (GET /:id)
 * e geração de PDF (Content-Type, assinatura %PDF e tamanho).
 *
 * Usa SQLite em memória (knexfile.test) — não toca no banco de desenvolvimento.
 */

// Garante segredos antes de carregar o app (dotenv não sobrescreve os já definidos).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key';
process.env.JWT_ACCESS_TOKEN_EXPIRATION = process.env.JWT_ACCESS_TOKEN_EXPIRATION || '15m';
process.env.JWT_REFRESH_TOKEN_EXPIRATION = process.env.JWT_REFRESH_TOKEN_EXPIRATION || '7d';

const request = require('supertest');
const bcrypt = require('bcrypt');
const app = require('../src/app');
const knex = require('../src/database');

// Lê o corpo binário (PDF) como Buffer.
function binaryParser(res, callback) {
  res.setEncoding('binary');
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => callback(null, Buffer.from(data, 'binary')));
}

const ids = {};
let token;

const createTechnicalServices = (overrides = {}) => ({
  filete: { enabled: false, altura: 3, comprimento: 150, stone_id: '', price: '' },
  borda: { enabled: false, tipo: 'reta', comprimento: 0, stone_id: '', price: '' },
  frontao: { enabled: false, altura: 10, comprimento: 0, stone_id: '', price: '' },
  saia: { enabled: false, altura: 10, comprimento: 0, stone_id: '', price: '' },
  rodapia: { enabled: false, altura: 0, comprimento: 0, stone_id: '', price: '' },
  rebaixoItaliano: { enabled: false, comprimento: 0, stone_id: '', price: '' },
  furos: { enabled: false, quantidade: 0, tipo: 'torneira', stone_id: '', price: '' },
  recorteCanto: { enabled: false, quantidade: 0, stone_id: '', price: '' },
  ...overrides,
});

beforeAll(async () => {
  await knex.migrate.latest();

  await knex('system_settings').insert({ maintenance_mode: false, contact_email: 'admin@test.com' });

  const [marmoraria] = await knex('marmorarias')
    .insert({ name: 'Marmoraria Teste', email: 'teste@marmoraria.com', status: 'ACTIVE' })
    .returning('*');
  ids.marmoraria = marmoraria.id;

  const password = await bcrypt.hash('user123', 10);
  const [user] = await knex('users')
    .insert({ name: 'Operador', email: 'op@teste.com', password, role: 'USER', marmoraria_id: marmoraria.id, is_active: true })
    .returning('*');
  ids.user = user.id;

  const [granito] = await knex('stones').insert({ name: 'Granito Preto', type: 'granito', price: 700, marmoraria_id: marmoraria.id }).returning('*');
  const [marmore] = await knex('stones').insert({ name: 'Marmore Branco', type: 'marmore', price: 1200, marmoraria_id: marmoraria.id }).returning('*');
  const [quartzo] = await knex('stones').insert({ name: 'Quartzo', type: 'quartzo', price: 1500, marmoraria_id: marmoraria.id }).returning('*');
  ids.granito = granito.id;
  ids.marmore = marmore.id;
  ids.quartzo = quartzo.id;

  const [instalacao] = await knex('services').insert({ name: 'Instalacao', price: 250, marmoraria_id: marmoraria.id }).returning('*');
  const [polimento] = await knex('services').insert({ name: 'Polimento', price: 80, marmoraria_id: marmoraria.id }).returning('*');
  ids.instalacao = instalacao.id;
  ids.polimento = polimento.id;

  const res = await request(app).post('/api/auth/login').send({ email: 'op@teste.com', password: 'user123' });
  expect(res.status).toBe(200);
  token = res.body.data.accessToken;
});

afterAll(async () => {
  await knex.destroy();
});

const auth = (req) => req.set('Authorization', `Bearer ${token}`);

async function expectValidPdf(body) {
  const res = await auth(request(app).post('/api/marmoraria/quotes/render-pdf').buffer().parse(binaryParser)).send(body);
  expect(res.status).toBe(200);
  expect(res.headers['content-type']).toMatch(/application\/pdf/);
  expect(Buffer.isBuffer(res.body)).toBe(true);
  expect(res.body.slice(0, 5).toString('latin1')).toBe('%PDF-');
  expect(res.body.length).toBeGreaterThan(1500);
  return res.body;
}

describe('Autenticação e proteção de rotas', () => {
  test('rejeita acesso sem token', async () => {
    const res = await request(app).get('/api/marmoraria/quotes');
    expect(res.status).toBe(401);
  });

  test('lista pedras da marmoraria autenticada', async () => {
    const res = await auth(request(app).get('/api/marmoraria/stones'));
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(3);
  });
});

describe('Orçamento: apenas uma pedra (simples)', () => {
  test('calcula e persiste o total da pedra', async () => {
    const body = {
      client: 'Cliente Simples',
      client_email: 'c@x.com',
      client_phone: '11999',
      client_address: 'Rua A',
      payment_term: 'À vista',
      discount: 0,
      service_ids: [],
      layoutPieces: [],
      layoutConfirmed: false,
      items: [{ id: 1, stone_id: ids.granito, largura: 200, altura: 60, technicalServices: createTechnicalServices(), canvasElements: [] }],
    };
    const res = await auth(request(app).post('/api/marmoraria/quotes')).send(body);
    expect(res.status).toBe(201);
    const q = res.body.data;
    expect(Number(q.area_total)).toBeCloseTo(1.2, 4);
    expect(Number(q.stone_total)).toBeCloseTo(840, 2);
    expect(Number(q.services_total)).toBeCloseTo(0, 2);
    expect(Number(q.subtotal)).toBeCloseTo(840, 2);
    expect(Number(q.total)).toBeCloseTo(840, 2);
    expect(q.items_count).toBe(1);

    await expectValidPdf({ ...body, totals: { totalArea: 1.2, totalStone: 840, totalTechnicalServices: 0, additionalServicesTotal: 0, subtotal: 840, total: 840 } });
  });
});

describe('Orçamento: uma pedra grande', () => {
  test('calcula área e total de uma bancada grande', async () => {
    const body = {
      client: 'Cliente Grande',
      payment_term: '50% Entrada + 50% Entrega',
      discount: 0,
      service_ids: [],
      layoutPieces: [],
      items: [{ id: 1, stone_id: ids.quartzo, largura: 300, altura: 120, technicalServices: createTechnicalServices(), canvasElements: [] }],
    };
    const res = await auth(request(app).post('/api/marmoraria/quotes')).send(body);
    expect(res.status).toBe(201);
    const q = res.body.data;
    expect(Number(q.area_total)).toBeCloseTo(3.6, 4);
    expect(Number(q.stone_total)).toBeCloseTo(5400, 2);
    expect(Number(q.total)).toBeCloseTo(5400, 2);

    await expectValidPdf({ ...body, totals: { totalArea: 3.6, totalStone: 5400, totalTechnicalServices: 0, additionalServicesTotal: 0, subtotal: 5400, total: 5400 } });
  });
});

describe('Orçamento: apenas com filete', () => {
  test('soma o valor manual do filete além da tira de pedra', async () => {
    const body = {
      client: 'Cliente Filete',
      payment_term: 'À vista',
      discount: 0,
      service_ids: [],
      layoutPieces: [],
      items: [{
        id: 1,
        stone_id: ids.granito,
        largura: 100,
        altura: 5,
        canvasElements: [],
        technicalServices: createTechnicalServices({
          filete: { enabled: true, altura: 3, comprimento: 100, stone_id: ids.granito, price: '80' },
        }),
      }],
    };
    const res = await auth(request(app).post('/api/marmoraria/quotes')).send(body);
    expect(res.status).toBe(201);
    const q = res.body.data;
    expect(Number(q.area_total)).toBeCloseTo(0.05, 4);
    expect(Number(q.stone_total)).toBeCloseTo(35, 2);
    expect(Number(q.services_total)).toBeCloseTo(80, 2);
    expect(Number(q.total)).toBeCloseTo(115, 2);

    await expectValidPdf({ ...body, totals: { totalArea: 0.05, totalStone: 35, totalTechnicalServices: 80, additionalServicesTotal: 0, subtotal: 115, total: 115 } });
  });
});

describe('Orçamento: duas pedras com layout consolidado', () => {
  let quoteId;
  test('persiste 2 peças, layout e total somado', async () => {
    const body = {
      client: 'Cliente Duas Pedras',
      payment_term: 'À vista',
      discount: 0,
      service_ids: [],
      layoutConfirmed: true,
      layoutPieces: [
        { quoteItemId: 1, x: 60, y: 80, rotation: 0, arranged: true },
        { quoteItemId: 2, x: 380, y: 80, rotation: 90, arranged: true },
      ],
      items: [
        { id: 1, stone_id: ids.granito, largura: 200, altura: 60, technicalServices: createTechnicalServices(), canvasElements: [] },
        { id: 2, stone_id: ids.marmore, largura: 150, altura: 60, technicalServices: createTechnicalServices(), canvasElements: [] },
      ],
    };
    const res = await auth(request(app).post('/api/marmoraria/quotes')).send(body);
    expect(res.status).toBe(201);
    const q = res.body.data;
    quoteId = q.id;
    // 1.2*700=840 + 0.9*1200=1080 = 1920
    expect(Number(q.stone_total)).toBeCloseTo(1920, 2);
    expect(Number(q.total)).toBeCloseTo(1920, 2);
    expect(q.items_count).toBe(2);

    await expectValidPdf({ ...body, totals: { totalArea: 2.1, totalStone: 1920, totalTechnicalServices: 0, additionalServicesTotal: 0, subtotal: 1920, total: 1920 } });
  });

  test('reabre o orçamento com peças e layout reconstruídos', async () => {
    const res = await auth(request(app).get(`/api/marmoraria/quotes/${quoteId}`));
    expect(res.status).toBe(200);
    const data = res.body.data;
    expect(data.items.length).toBe(2);
    expect(data.layoutConfirmed).toBe(true);
    expect(data.layoutPieces.length).toBe(2);
    expect(String(data.items[0].stone_id)).toBe(String(ids.granito));
    // Reabrir devolve os totais GUARDADOS (não recalcula) — orçamentos antigos
    // não são afetados por mudanças posteriores na regra de preço.
    expect(Number(data.total)).toBeCloseTo(1920, 2);
    expect(Number(data.stone_total)).toBeCloseTo(1920, 2);
  });
});

describe('Orçamento: combinação completa (materiais, acabamentos, elementos, extras, desconto)', () => {
  test('calcula subtotal e total com todas as parcelas', async () => {
    const body = {
      client: 'Cliente Combo',
      payment_term: '3x sem juros',
      discount: 200,
      service_ids: [ids.instalacao, ids.polimento], // 250 + 80 = 330
      layoutConfirmed: true,
      layoutPieces: [
        { quoteItemId: 1, x: 60, y: 80, rotation: 0, arranged: true },
        { quoteItemId: 2, x: 420, y: 80, rotation: 0, arranged: true },
      ],
      items: [
        {
          id: 1,
          stone_id: ids.marmore, // 250x60 => 1.5 m² * 1200 = 1800
          largura: 250,
          altura: 60,
          borda_tipo: 'boleada',
          canvasElements: [
            { id: 11, type: 'cuba', widthCm: 50, heightCm: 40, price: '150', x: 10, y: 10 },
            { id: 12, type: 'cooktop', widthCm: 60, heightCm: 40, price: '', x: 120, y: 10 },
          ],
          technicalServices: createTechnicalServices({
            borda: { enabled: true, tipo: 'boleada', comprimento: 250, stone_id: ids.marmore, price: '120' },
            furos: { enabled: true, quantidade: 2, tipo: 'torneira', stone_id: ids.marmore, price: '40' },
          }),
        },
        {
          id: 2,
          stone_id: ids.granito, // 120x60 => 0.72 m² * 700 = 504
          largura: 120,
          altura: 60,
          canvasElements: [],
          technicalServices: createTechnicalServices({
            filete: { enabled: true, altura: 3, comprimento: 120, stone_id: ids.granito, price: '60' },
          }),
        },
      ],
    };
    const res = await auth(request(app).post('/api/marmoraria/quotes')).send(body);
    expect(res.status).toBe(201);
    const q = res.body.data;
    // stone: 1800 + 504 = 2304
    expect(Number(q.stone_total)).toBeCloseTo(2304, 2);
    // cuba=150(manual). cooktop NÃO é pedra → referência 0 (sem manual => 0).
    // borda=120, furos=40, filete=60. total técnicos = 150+0+120+40+60 = 370
    // extras: 330 ; services_total = 370 + 330 = 700
    expect(Number(q.services_total)).toBeCloseTo(700, 2);
    // subtotal = 2304 + 370 + 330 = 3004 ; total = 3004 - 200 = 2804
    expect(Number(q.subtotal)).toBeCloseTo(3004, 2);
    expect(Number(q.discount)).toBeCloseTo(200, 2);
    expect(Number(q.total)).toBeCloseTo(2804, 2);

    await expectValidPdf({
      ...body,
      totals: { totalArea: 2.22, totalStone: 2304, totalTechnicalServices: 370, additionalServicesTotal: 330, subtotal: 3004, total: 2804 },
    });
  });
});

describe('Regra de preço manual (fallback para referência)', () => {
  test('serviço/elemento SEM preço manual usa o valor de referência; com preço usa o manual', async () => {
    const body = {
      client: 'Cliente Fallback',
      payment_term: 'À vista',
      discount: 0,
      service_ids: [],
      layoutPieces: [],
      items: [{
        id: 1,
        stone_id: ids.granito, // 200x60 => 1.2 m² * 700 = 840
        largura: 200,
        altura: 60,
        canvasElements: [
          // cuba NÃO é pedra: sem preço manual => 0 (não consome material)
          { id: 11, type: 'cuba', widthCm: 50, heightCm: 40, price: '', stone_id: ids.granito, x: 10, y: 10 },
        ],
        technicalServices: createTechnicalServices({
          // sem preço manual => referência = 3*200/10000 * 700 = 42
          filete: { enabled: true, altura: 3, comprimento: 200, stone_id: ids.granito, price: '' },
          // com preço manual => 90 (ignora a referência)
          borda: { enabled: true, tipo: 'reta', comprimento: 100, stone_id: ids.granito, price: '90' },
        }),
      }],
    };
    const res = await auth(request(app).post('/api/marmoraria/quotes')).send(body);
    expect(res.status).toBe(201);
    const q = res.body.data;
    expect(Number(q.stone_total)).toBeCloseTo(840, 2);
    // cuba não é pedra (0) + filete(ref 42) + borda(manual 90) = 132
    expect(Number(q.services_total)).toBeCloseTo(132, 2);
    expect(Number(q.total)).toBeCloseTo(972, 2);
  });

  test('preço manual "0" explícito é respeitado (não vira referência)', async () => {
    const body = {
      client: 'Cliente Zero',
      payment_term: 'À vista',
      discount: 0,
      service_ids: [],
      layoutPieces: [],
      items: [{
        id: 1,
        stone_id: ids.granito,
        largura: 200,
        altura: 60,
        canvasElements: [],
        technicalServices: createTechnicalServices({
          filete: { enabled: true, altura: 3, comprimento: 200, stone_id: ids.granito, price: '0' },
        }),
      }],
    };
    const res = await auth(request(app).post('/api/marmoraria/quotes')).send(body);
    expect(res.status).toBe(201);
    // filete grátis (0), não a referência 42
    expect(Number(res.body.data.services_total)).toBeCloseTo(0, 2);
    expect(Number(res.body.data.total)).toBeCloseTo(840, 2);
  });
});

describe('Fidelidade editor → banco (round-trip de coordenadas)', () => {
  test('elementos e desenhos de serviço são guardados e reabertos com coordenadas idênticas', async () => {
    const elements = [
      { id: 11, type: 'cuba', widthCm: 50, heightCm: 40, price: '150', stone_id: ids.granito, x: 30.5, y: 12.25 },
      { id: 12, type: 'cooktop', widthCm: 60, heightCm: 40, price: '200', stone_id: ids.granito, x: 120, y: 12 },
    ];
    const serviceDrawings = [{ id: 'svc-filete-1', serviceKey: 'filete', x: 20, y: 2, rotation: 0, visible: true }];
    const body = {
      client: 'Cliente Round-Trip',
      payment_term: 'À vista',
      discount: 0,
      service_ids: [],
      layoutPieces: [],
      items: [{
        id: 1, stone_id: ids.granito, largura: 200, altura: 60,
        canvasElements: elements,
        serviceDrawings,
        technicalServices: createTechnicalServices({ filete: { enabled: true, altura: 3, comprimento: 180, stone_id: ids.granito, price: '' } }),
      }],
    };
    const create = await auth(request(app).post('/api/marmoraria/quotes')).send(body);
    expect(create.status).toBe(201);

    const reopen = await auth(request(app).get(`/api/marmoraria/quotes/${create.body.data.id}`));
    expect(reopen.status).toBe(200);
    const item = reopen.body.data.items[0];
    // coordenadas e dimensões preservadas EXATAMENTE (o PDF e o editor usam estes mesmos cm)
    expect(item.canvasElements).toEqual(elements);
    expect(item.serviceDrawings).toEqual(serviceDrawings);
    expect(Number(item.largura)).toBe(200);
    expect(Number(item.altura)).toBe(60);
  });
});

describe('Listagem de orçamentos', () => {
  test('retorna todos os orçamentos criados da marmoraria', async () => {
    const res = await auth(request(app).get('/api/marmoraria/quotes'));
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(5);
  });
});

describe('CRUD de pedras', () => {
  test('cria, edita e remove (soft delete) uma pedra', async () => {
    const created = await auth(request(app).post('/api/marmoraria/stones'))
      .send({ name: 'Pedra Temp', type: 'Granito', price: 500, thickness: '2cm', color: 'Cinza' });
    expect(created.status).toBe(201);
    const stoneId = created.body.data.id;

    const updated = await auth(request(app).put(`/api/marmoraria/stones/${stoneId}`))
      .send({ price: 999, color: 'Preto' });
    expect(updated.status).toBe(200);
    expect(Number(updated.body.data.price)).toBeCloseTo(999, 2);
    expect(updated.body.data.color).toBe('Preto');

    const removed = await auth(request(app).delete(`/api/marmoraria/stones/${stoneId}`));
    expect(removed.status).toBe(200);

    const list = await auth(request(app).get('/api/marmoraria/stones'));
    expect(list.body.data.find((s) => s.id === stoneId)).toBeUndefined();
  });

  test('rejeita criar pedra sem nome', async () => {
    const res = await auth(request(app).post('/api/marmoraria/stones')).send({ price: 100 });
    expect(res.status).toBe(400);
  });

  test('404 ao editar pedra inexistente', async () => {
    const res = await auth(request(app).put('/api/marmoraria/stones/00000000-0000-0000-0000-000000000000')).send({ price: 1 });
    expect(res.status).toBe(404);
  });
});

describe('CRUD de serviços', () => {
  test('cria, edita e remove um serviço', async () => {
    const created = await auth(request(app).post('/api/marmoraria/services')).send({ name: 'Serviço Temp', price: 100 });
    expect(created.status).toBe(201);
    const serviceId = created.body.data.id;

    const updated = await auth(request(app).put(`/api/marmoraria/services/${serviceId}`)).send({ name: 'Serviço Editado', price: 175 });
    expect(updated.status).toBe(200);
    expect(updated.body.data.name).toBe('Serviço Editado');
    expect(Number(updated.body.data.price)).toBeCloseTo(175, 2);

    const removed = await auth(request(app).delete(`/api/marmoraria/services/${serviceId}`));
    expect(removed.status).toBe(200);

    const list = await auth(request(app).get('/api/marmoraria/services'));
    expect(list.body.data.find((s) => s.id === serviceId)).toBeUndefined();
  });
});

describe('PDF com desenho 2D e render 3D', () => {
  test('gera PDF válido embutindo a imagem 3D (data URL PNG)', async () => {
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAEklEQVR4nGM4UWHzHx9mGBkKANOnnsGxplPJAAAAAElFTkSuQmCC';
    const body = {
      client: 'Cliente 3D',
      payment_term: 'À vista',
      discount: 0,
      service_ids: [],
      layoutPieces: [],
      items: [{
        id: 1, stone_id: ids.granito, largura: 200, altura: 60, technicalServices: createTechnicalServices(), canvasElements: [],
        services: [{ id: 's1', serviceKey: 'filete', stone_id: ids.granito, comprimento: 100, altura: 3, price: '80', x: 10, y: 10, rotation: 90 }],
      }],
      viewer3d: { 1: png },
      totals: { totalArea: 1.2, totalStone: 840, totalTechnicalServices: 80, additionalServicesTotal: 0, subtotal: 920, total: 920 },
    };
    // Não deve crashar ao desenhar o 2D (com serviço rotacionado) nem ao embutir a imagem 3D.
    await expectValidPdf(body);
  });
});

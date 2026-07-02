/**
 * Testes dos endpoints adicionados nesta fase:
 *  - PATCH /quotes/:id/status  (mudança de status do orçamento)
 *  - DELETE /quotes/:id        (remoção do orçamento + peças)
 *  - GET   /clients            (clientes agregados a partir dos orçamentos)
 *
 * SQLite em memória (knexfile.test) — isolado do banco de desenvolvimento.
 */

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key';
process.env.JWT_ACCESS_TOKEN_EXPIRATION = process.env.JWT_ACCESS_TOKEN_EXPIRATION || '15m';
process.env.JWT_REFRESH_TOKEN_EXPIRATION = process.env.JWT_REFRESH_TOKEN_EXPIRATION || '7d';

const request = require('supertest');
const bcrypt = require('bcrypt');
const app = require('../src/app');
const knex = require('../src/database');

const ids = {};
let token;

const auth = (req) => req.set('Authorization', `Bearer ${token}`);

async function createQuote(client, stoneId, largura = 200, altura = 60) {
  const res = await auth(request(app).post('/api/marmoraria/quotes')).send({
    client,
    payment_term: 'À vista',
    discount: 0,
    service_ids: [],
    layoutPieces: [],
    items: [{ id: 1, stone_id: stoneId, largura, altura, technicalServices: {}, canvasElements: [] }],
  });
  expect(res.status).toBe(201);
  return res.body.data;
}

beforeAll(async () => {
  await knex.migrate.latest();
  await knex('system_settings').insert({ maintenance_mode: false, contact_email: 'admin@test.com' });

  const [marmoraria] = await knex('marmorarias')
    .insert({ name: 'Marmoraria Ações', email: 'acoes@marmoraria.com', status: 'ACTIVE' })
    .returning('*');
  ids.marmoraria = marmoraria.id;

  const password = await bcrypt.hash('user123', 10);
  await knex('users').insert({
    name: 'Operador', email: 'acoes@op.com', password, role: 'USER', marmoraria_id: marmoraria.id, is_active: true,
  });

  const [granito] = await knex('stones')
    .insert({ name: 'Granito Preto', type: 'granito', price: 700, marmoraria_id: marmoraria.id })
    .returning('*');
  ids.granito = granito.id;

  const res = await request(app).post('/api/auth/login').send({ email: 'acoes@op.com', password: 'user123' });
  expect(res.status).toBe(200);
  token = res.body.data.accessToken;
});

afterAll(async () => {
  await knex.destroy();
});

describe('PATCH /quotes/:id/status', () => {
  test('muda o status para um valor válido do enum', async () => {
    const quote = await createQuote('Cliente Status', ids.granito);
    expect(quote.status).toBe('PENDENTE');

    const res = await auth(request(app).patch(`/api/marmoraria/quotes/${quote.id}/status`)).send({ status: 'APROVADO' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('APROVADO');
  });

  test('rejeita status inválido com 400', async () => {
    const quote = await createQuote('Cliente Status 2', ids.granito);
    const res = await auth(request(app).patch(`/api/marmoraria/quotes/${quote.id}/status`)).send({ status: 'BANANA' });
    expect(res.status).toBe(400);
  });

  test('404 ao mudar status de orçamento inexistente', async () => {
    const res = await auth(request(app).patch('/api/marmoraria/quotes/00000000-0000-0000-0000-000000000000/status')).send({ status: 'APROVADO' });
    expect(res.status).toBe(404);
  });
});

describe('GET /clients', () => {
  test('agrega clientes a partir dos orçamentos com contagem e total', async () => {
    await createQuote('Cliente Recorrente', ids.granito, 100, 60); // 0.6 m² * 700 = 420
    await createQuote('Cliente Recorrente', ids.granito, 100, 60); // + 420 = 840 em 2 orçamentos

    const res = await auth(request(app).get('/api/marmoraria/clients'));
    expect(res.status).toBe(200);
    const recorrente = res.body.data.find((c) => c.name === 'Cliente Recorrente');
    expect(recorrente).toBeDefined();
    expect(recorrente.quotes_count).toBe(2);
    expect(Number(recorrente.total)).toBeCloseTo(840, 2);
  });
});

describe('DELETE /quotes/:id', () => {
  test('remove o orçamento e some da listagem', async () => {
    const quote = await createQuote('Cliente Deletar', ids.granito);

    const del = await auth(request(app).delete(`/api/marmoraria/quotes/${quote.id}`));
    expect(del.status).toBe(200);

    const show = await auth(request(app).get(`/api/marmoraria/quotes/${quote.id}`));
    expect(show.status).toBe(404);

    const list = await auth(request(app).get('/api/marmoraria/quotes'));
    expect(list.body.data.find((q) => q.id === quote.id)).toBeUndefined();
  });

  test('404 ao remover orçamento inexistente', async () => {
    const res = await auth(request(app).delete('/api/marmoraria/quotes/00000000-0000-0000-0000-000000000000'));
    expect(res.status).toBe(404);
  });
});

describe('Serviços como instâncias (múltiplos por tipo)', () => {
  test('precifica 2 filetes + 1 borda (manual + automático)', async () => {
    const res = await auth(request(app).post('/api/marmoraria/quotes')).send({
      client: 'Cliente Multi-Serviço',
      payment_term: 'À vista',
      discount: 0,
      service_ids: [],
      layoutPieces: [],
      items: [{
        id: 1, stone_id: ids.granito, largura: 200, altura: 60, technicalServices: {}, canvasElements: [],
        services: [
          { id: 's1', serviceKey: 'filete', stone_id: ids.granito, comprimento: 100, altura: 3, price: '80', x: 5, y: 5, rotation: 0 },
          { id: 's2', serviceKey: 'filete', stone_id: ids.granito, comprimento: 100, altura: 3, price: '50', x: 20, y: 20, rotation: 90 },
          { id: 's3', serviceKey: 'borda', stone_id: ids.granito, comprimento: 100, price: '', x: 30, y: 30, rotation: 0 },
        ],
      }],
    });
    expect(res.status).toBe(201);
    const q = res.body.data;
    expect(Number(q.stone_total)).toBeCloseTo(840, 2);
    // filete1=80 + filete2=50 + borda(ref 100 * 700/100 = 700) = 830
    expect(Number(q.services_total)).toBeCloseTo(830, 2);
    expect(Number(q.total)).toBeCloseTo(1670, 2);
  });

  test('reabre preservando o array services', async () => {
    const create = await auth(request(app).post('/api/marmoraria/quotes')).send({
      client: 'Cliente Reabrir Serviços',
      payment_term: 'À vista', discount: 0, service_ids: [], layoutPieces: [],
      items: [{
        id: 1, stone_id: ids.granito, largura: 100, altura: 50, technicalServices: {}, canvasElements: [],
        services: [{ id: 'sx', serviceKey: 'frontao', stone_id: ids.granito, comprimento: 80, altura: 10, price: '120', x: 8, y: 8, rotation: 0 }],
      }],
    });
    expect(create.status).toBe(201);
    const reopen = await auth(request(app).get(`/api/marmoraria/quotes/${create.body.data.id}`));
    expect(reopen.status).toBe(200);
    const item = reopen.body.data.items[0];
    expect(Array.isArray(item.services)).toBe(true);
    expect(item.services.length).toBe(1);
    expect(item.services[0].serviceKey).toBe('frontao');
    expect(Number(item.services[0].price)).toBe(120);
    expect(Number(item.services[0].rotation)).toBe(0);
  });

  test('tira é precificada por área como o filete (não cai no default 0)', async () => {
    const res = await auth(request(app).post('/api/marmoraria/quotes')).send({
      client: 'Cliente Tira',
      payment_term: 'À vista', discount: 0, service_ids: [], layoutPieces: [],
      items: [{
        id: 1, stone_id: ids.granito, largura: 100, altura: 50, technicalServices: {}, canvasElements: [],
        // tira 200cm x 5cm sem valor manual => ref = (5*200/10000) * 700 = 70
        services: [{ id: 't1', serviceKey: 'tira', stone_id: ids.granito, comprimento: 200, altura: 5, price: '', x: 4, y: 4, rotation: 0 }],
      }],
    });
    expect(res.status).toBe(201);
    expect(Number(res.body.data.services_total)).toBeCloseTo(70, 2);
  });
});

describe('Classificação pedra vs item avulso', () => {
  test('cuba e cooktop NÃO consomem pedra; área seca SIM', async () => {
    const res = await auth(request(app).post('/api/marmoraria/quotes')).send({
      client: 'Cliente Classificação',
      payment_term: 'À vista', discount: 0, service_ids: [], layoutPieces: [],
      items: [{
        id: 1, stone_id: ids.granito, largura: 200, altura: 60, technicalServices: {}, services: [],
        canvasElements: [
          { id: 1, type: 'cooktop', widthCm: 60, heightCm: 40, price: '', stone_id: ids.granito, x: 5, y: 5 },
          { id: 2, type: 'cuba', widthCm: 50, heightCm: 40, price: '', stone_id: ids.granito, x: 80, y: 5 },
          { id: 3, type: 'areaSeca', widthCm: 80, heightCm: 50, price: '', stone_id: ids.granito, x: 5, y: 30 },
        ],
      }],
    });
    expect(res.status).toBe(201);
    const q = res.body.data;
    // chapa: 1.2 m² * 700 = 840 ; elementos: cooktop 0 + cuba 0 + areaSeca(0.4*700=280) = 280
    expect(Number(q.stone_total)).toBeCloseTo(840, 2);
    expect(Number(q.services_total)).toBeCloseTo(280, 2);
    expect(Number(q.total)).toBeCloseTo(1120, 2);
  });
});

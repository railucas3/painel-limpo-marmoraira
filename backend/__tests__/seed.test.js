/**
 * Verifica que o seed inicial deixa o sistema pronto para uso:
 * cria a marmoraria-modelo COM catálogo de pedras e serviços, e o operador
 * consegue autenticar-se. Antes da correção, o seed não criava pedras/serviços
 * e o orçamento abria sem materiais selecionáveis.
 */
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key';
process.env.JWT_ACCESS_TOKEN_EXPIRATION = process.env.JWT_ACCESS_TOKEN_EXPIRATION || '15m';
process.env.JWT_REFRESH_TOKEN_EXPIRATION = process.env.JWT_REFRESH_TOKEN_EXPIRATION || '7d';

const request = require('supertest');
const app = require('../src/app');
const knex = require('../src/database');
const seed = require('../src/database/seeds/initial_data');

beforeAll(async () => {
  await knex.migrate.latest();
  await seed.seed(knex);
});

afterAll(async () => {
  await knex.destroy();
});

test('seed cria catálogo de pedras e serviços para a marmoraria-modelo', async () => {
  const marmoraria = await knex('marmorarias').where({ email: 'contato@marmoraria-modelo.com' }).first();
  expect(marmoraria).toBeTruthy();

  const stones = await knex('stones').where({ marmoraria_id: marmoraria.id }).andWhere('deleted_at', null);
  const services = await knex('services').where({ marmoraria_id: marmoraria.id });

  expect(stones.length).toBeGreaterThanOrEqual(3);
  expect(services.length).toBeGreaterThanOrEqual(1);
  // preços coerentes (> 0)
  expect(stones.every((s) => Number(s.price) > 0)).toBe(true);
});

test('operador-modelo autentica e enxerga o catálogo via API', async () => {
  const login = await request(app).post('/api/auth/login').send({ email: 'operador@marmoraria-modelo.com', password: 'user123' });
  expect(login.status).toBe(200);
  const token = login.body.data.accessToken;

  const stones = await request(app).get('/api/marmoraria/stones').set('Authorization', `Bearer ${token}`);
  expect(stones.status).toBe(200);
  expect(stones.body.data.length).toBeGreaterThanOrEqual(3);
});

test('seed é idempotente (re-executar não duplica nem deixa órfãos)', async () => {
  await seed.seed(knex);
  const marmorarias = await knex('marmorarias').count('* as n').first();
  expect(Number(marmorarias.n)).toBe(1);
  const orphanStones = await knex('stones')
    .whereNotIn('marmoraria_id', knex('marmorarias').select('id'));
  expect(orphanStones.length).toBe(0);
});

/**
 * Auditoria 2 — cobertura das áreas antes sem teste:
 *  - Área administrativa (Super Admin): stats, settings, logs, marmorarias CRUD, planos CRUD
 *  - Autenticação: login, refresh, logout, papéis, rate limit de login
 *  - Permissões / segurança das rotas: 401 sem token, 403 USER em rota admin
 *  - Isolamento por marmoraria (multi-tenant): um tenant não vê dados do outro
 *  - Middlewares: modo manutenção e marmoraria bloqueada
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
const tokens = {};

const bearer = (t) => ({ Authorization: `Bearer ${t}` });

beforeAll(async () => {
  await knex.migrate.latest();

  await knex('system_settings').insert({ maintenance_mode: false, contact_email: 'admin@test.com', features_config: JSON.stringify({ allow_trial: true }) });

  const adminPwd = await bcrypt.hash('admin123', 10);
  const [admin] = await knex('users').insert({ name: 'Super Admin', email: 'admin@test.com', password: adminPwd, role: 'SUPER_ADMIN', is_active: true }).returning('*');
  ids.admin = admin.id;

  const pwd = await bcrypt.hash('user123', 10);
  const [mA] = await knex('marmorarias').insert({ name: 'Marmoraria A', email: 'a@m.com', status: 'ACTIVE' }).returning('*');
  const [mB] = await knex('marmorarias').insert({ name: 'Marmoraria B', email: 'b@m.com', status: 'ACTIVE' }).returning('*');
  ids.mA = mA.id; ids.mB = mB.id;
  const [uA] = await knex('users').insert({ name: 'User A', email: 'ua@test.com', password: pwd, role: 'USER', marmoraria_id: mA.id, is_active: true }).returning('*');
  const [uB] = await knex('users').insert({ name: 'User B', email: 'ub@test.com', password: pwd, role: 'USER', marmoraria_id: mB.id, is_active: true }).returning('*');
  ids.uA = uA.id; ids.uB = uB.id;

  const [sA] = await knex('stones').insert({ name: 'Pedra A', type: 'Granito', price: 700, marmoraria_id: mA.id }).returning('*');
  const [sB] = await knex('stones').insert({ name: 'Pedra B', type: 'Granito', price: 900, marmoraria_id: mB.id }).returning('*');
  ids.sA = sA.id; ids.sB = sB.id;

  await knex('plans').insert({ name: 'Plano Base', price: 99.9, duration_days: 30, features: JSON.stringify({}), is_active: true });

  const la = await request(app).post('/api/auth/login').send({ email: 'admin@test.com', password: 'admin123' });
  tokens.admin = la.body.data.accessToken;
  const lua = await request(app).post('/api/auth/login').send({ email: 'ua@test.com', password: 'user123' });
  tokens.uA = lua.body.data.accessToken;
  tokens.refreshA = lua.body.data.refreshToken;
  const lub = await request(app).post('/api/auth/login').send({ email: 'ub@test.com', password: 'user123' });
  tokens.uB = lub.body.data.accessToken;
});

afterAll(async () => { await knex.destroy(); });

describe('Autenticação', () => {
  test('login válido devolve tokens e dados do utilizador', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'ua@test.com', password: 'user123' });
    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.refreshToken).toBeTruthy();
    expect(res.body.data.user.email).toBe('ua@test.com');
  });

  test('senha errada → 401', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'ua@test.com', password: 'errada' });
    expect(res.status).toBe(401);
  });

  test('papel exigido diferente → 403', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'ua@test.com', password: 'user123', role: 'SUPER_ADMIN' });
    expect(res.status).toBe(403);
  });

  test('refresh devolve novo par de tokens e invalida o antigo', async () => {
    const login = await request(app).post('/api/auth/login').send({ email: 'ub@test.com', password: 'user123' });
    const oldRefresh = login.body.data.refreshToken;
    const r1 = await request(app).post('/api/auth/refresh').send({ refreshToken: oldRefresh });
    expect(r1.status).toBe(200);
    expect(r1.body.data.accessToken).toBeTruthy();
    // o refresh antigo foi removido → reutilizar falha
    const r2 = await request(app).post('/api/auth/refresh').send({ refreshToken: oldRefresh });
    expect(r2.status).toBe(401);
  });

  test('logout invalida o refresh token', async () => {
    const login = await request(app).post('/api/auth/login').send({ email: 'ub@test.com', password: 'user123' });
    const refresh = login.body.data.refreshToken;
    const out = await request(app).post('/api/auth/logout').send({ refreshToken: refresh });
    expect(out.status).toBe(200);
    const after = await request(app).post('/api/auth/refresh').send({ refreshToken: refresh });
    expect(after.status).toBe(401);
  });
});

describe('Proteção e permissões de rotas', () => {
  test('rota admin sem token → 401', async () => {
    const res = await request(app).get('/api/admin/stats');
    expect(res.status).toBe(401);
  });

  test('USER comum em rota admin → 403', async () => {
    const res = await request(app).get('/api/admin/stats').set(bearer(tokens.uA));
    expect(res.status).toBe(403);
  });

  test('token inválido → 401', async () => {
    const res = await request(app).get('/api/marmoraria/stones').set(bearer('lixo.token.invalido'));
    expect(res.status).toBe(401);
  });
});

describe('Área administrativa', () => {
  test('stats agrega marmorarias e receita', async () => {
    const res = await request(app).get('/api/admin/stats').set(bearer(tokens.admin));
    expect(res.status).toBe(200);
    expect(res.body.data.stats.totalMarmorarias).toBeGreaterThanOrEqual(2);
    expect(typeof res.body.data.stats.totalRevenue).toBe('number');
  });

  test('GET e UPDATE de system settings (jsonb features_config) funcionam', async () => {
    const get = await request(app).get('/api/admin/settings').set(bearer(tokens.admin));
    expect(get.status).toBe(200);

    // reenvia o objeto inteiro como o frontend faz (features_config vem como string do sqlite)
    const payload = { ...get.body.data, maintenance_mode: false, contact_email: 'novo@suporte.com' };
    const put = await request(app).put('/api/admin/settings').set(bearer(tokens.admin)).send(payload);
    expect(put.status).toBe(200);
    expect(put.body.data.contact_email).toBe('novo@suporte.com');
  });

  test('audit logs acessíveis ao admin', async () => {
    const res = await request(app).get('/api/admin/logs').set(bearer(tokens.admin));
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  test('CRUD de marmoraria + login do dono criado', async () => {
    const create = await request(app).post('/api/admin/marmorarias').set(bearer(tokens.admin)).send({
      name: 'Marmoraria Nova', email: 'nova@m.com', owner_email: 'dono@nova.com', owner_password: 'senha123',
    });
    expect(create.status).toBe(201);
    const newId = create.body.data.id;

    // o dono consegue logar
    const ownerLogin = await request(app).post('/api/auth/login').send({ email: 'dono@nova.com', password: 'senha123' });
    expect(ownerLogin.status).toBe(200);

    // index e show
    const index = await request(app).get('/api/admin/marmorarias').set(bearer(tokens.admin));
    expect(index.body.data.find((m) => m.id === newId)).toBeTruthy();
    const show = await request(app).get(`/api/admin/marmorarias/${newId}`).set(bearer(tokens.admin));
    expect(show.status).toBe(200);

    // bloquear → o dono perde acesso às rotas da marmoraria
    await request(app).patch(`/api/admin/marmorarias/${newId}/status`).set(bearer(tokens.admin)).send({ status: 'BLOCKED' });
    const blocked = await request(app).get('/api/marmoraria/stones').set(bearer(ownerLogin.body.data.accessToken));
    expect(blocked.status).toBe(403);

    // soft delete
    const del = await request(app).delete(`/api/admin/marmorarias/${newId}`).set(bearer(tokens.admin));
    expect(del.status).toBe(200);
    const index2 = await request(app).get('/api/admin/marmorarias').set(bearer(tokens.admin));
    expect(index2.body.data.find((m) => m.id === newId)).toBeUndefined();
  });

  test('e-mail de login duplicado ao criar marmoraria → 409', async () => {
    const res = await request(app).post('/api/admin/marmorarias').set(bearer(tokens.admin)).send({
      name: 'Dup', email: 'dup@m.com', owner_email: 'ua@test.com', owner_password: 'senha123',
    });
    expect(res.status).toBe(409);
  });

  test('CRUD de planos', async () => {
    const create = await request(app).post('/api/admin/plans').set(bearer(tokens.admin)).send({ name: 'Plano Pro', price: 199.9, duration_days: 30 });
    expect(create.status).toBe(201);
    const id = create.body.data.id;
    const upd = await request(app).put(`/api/admin/plans/${id}`).set(bearer(tokens.admin)).send({ price: 149.9 });
    expect(upd.status).toBe(200);
    expect(Number(upd.body.data.price)).toBeCloseTo(149.9, 2);
    const del = await request(app).delete(`/api/admin/plans/${id}`).set(bearer(tokens.admin));
    expect(del.status).toBe(200);
  });
});

describe('Isolamento multi-tenant', () => {
  test('User A só vê as próprias pedras', async () => {
    const res = await request(app).get('/api/marmoraria/stones').set(bearer(tokens.uA));
    expect(res.status).toBe(200);
    expect(res.body.data.every((s) => s.marmoraria_id === ids.mA)).toBe(true);
    expect(res.body.data.find((s) => s.id === ids.sB)).toBeUndefined();
  });

  test('User A não consegue editar pedra da marmoraria B (404)', async () => {
    const res = await request(app).put(`/api/marmoraria/stones/${ids.sB}`).set(bearer(tokens.uA)).send({ price: 1 });
    expect(res.status).toBe(404);
  });

  test('User A não vê orçamento criado por User B', async () => {
    const create = await request(app).post('/api/marmoraria/quotes').set(bearer(tokens.uB)).send({
      client: 'Cliente B', items: [{ id: 1, stone_id: ids.sB, largura: 100, altura: 50, technicalServices: {}, canvasElements: [] }],
    });
    expect(create.status).toBe(201);
    const quoteId = create.body.data.id;
    const show = await request(app).get(`/api/marmoraria/quotes/${quoteId}`).set(bearer(tokens.uA));
    expect(show.status).toBe(404);
  });

  test('orçamento não usa preço de pedra de outro tenant', async () => {
    // User A referencia a pedra de B (preço 900). Deve ser ignorada → stone_total 0.
    const res = await request(app).post('/api/marmoraria/quotes').set(bearer(tokens.uA)).send({
      client: 'Cliente A', items: [{ id: 1, stone_id: ids.sB, largura: 100, altura: 100, technicalServices: {}, canvasElements: [] }],
    });
    expect(res.status).toBe(201);
    expect(Number(res.body.data.stone_total)).toBeCloseTo(0, 2);
  });
});

describe('Middlewares de acesso', () => {
  test('modo manutenção bloqueia USER (503) mas não o admin', async () => {
    const get = await request(app).get('/api/admin/settings').set(bearer(tokens.admin));
    await request(app).put('/api/admin/settings').set(bearer(tokens.admin)).send({ ...get.body.data, maintenance_mode: true });

    const userBlocked = await request(app).get('/api/marmoraria/stones').set(bearer(tokens.uA));
    expect(userBlocked.status).toBe(503);

    const adminOk = await request(app).get('/api/admin/stats').set(bearer(tokens.admin));
    expect(adminOk.status).toBe(200);

    // restaura
    await request(app).put('/api/admin/settings').set(bearer(tokens.admin)).send({ ...get.body.data, maintenance_mode: false });
    const userOk = await request(app).get('/api/marmoraria/stones').set(bearer(tokens.uA));
    expect(userOk.status).toBe(200);
  });
});

describe('Perfil do utilizador e da marmoraria', () => {
  test('GET /users/profile devolve user + marmoraria', async () => {
    const res = await request(app).get('/api/users/profile').set(bearer(tokens.uA));
    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe('ua@test.com');
    expect(res.body.data.marmoraria.id).toBe(ids.mA);
  });

  test('GET/PUT /marmoraria/profile (perfil próprio, JSON aninhado)', async () => {
    const put = await request(app).put('/api/marmoraria/profile').set(bearer(tokens.uA)).send({
      name: 'Marmoraria A Editada',
      social_links: { instagram: '@a' },
      business_hours: { seg: '08:00-18:00' },
    });
    expect(put.status).toBe(200);
    expect(put.body.data.name).toBe('Marmoraria A Editada');
    expect(put.body.data.social_links.instagram).toBe('@a');

    const get = await request(app).get('/api/marmoraria/profile').set(bearer(tokens.uA));
    expect(get.body.data.business_hours.seg).toBe('08:00-18:00');
  });
});

// DEVE ser o último: o limiter de login esgota a quota do IP e bloquearia logins seguintes.
describe('zzz — rate limit de login', () => {
  test('dispara 429 após várias tentativas falhadas', async () => {
    let got429 = false;
    for (let i = 0; i < 12; i += 1) {
      const res = await request(app).post('/api/auth/login').send({ email: 'naoexiste@test.com', password: 'xxxxxx' });
      if (res.status === 429) { got429 = true; break; }
    }
    expect(got429).toBe(true);
  });
});

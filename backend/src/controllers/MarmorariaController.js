const { randomUUID } = require('crypto');
const bcrypt = require('bcrypt');
const knex = require('../database');
const { z } = require('zod');
const AppError = require('../utils/AppError');

// jsonb: pg devolve objeto; sqlite devolve string. Normaliza.
const parseJson = (value, fallback = null) => {
  if (value == null) return fallback;
  if (typeof value === 'object') return value;
  try { return JSON.parse(value); } catch { return fallback; }
};

const withProfileJson = (m) => ({
  ...m,
  social_links: parseJson(m.social_links, {}),
  business_hours: parseJson(m.business_hours, {}),
});

class MarmorariaController {
  // Perfil da própria marmoraria (utilizador autenticado do tenant).
  async getOwnProfile(req, res) {
    const { marmoraria_id } = req.user;
    if (!marmoraria_id) throw new AppError('Utilizador sem marmoraria associada', 404);
    const m = await knex('marmorarias').where({ id: marmoraria_id }).first();
    if (!m) throw new AppError('Marmoraria não encontrada', 404);
    res.status(200).json({ success: true, data: withProfileJson(m) });
  }

  async updateOwnProfile(req, res) {
    const { marmoraria_id } = req.user;
    if (!marmoraria_id) throw new AppError('Utilizador sem marmoraria associada', 404);

    const schema = z.object({
      name: z.string().min(2).optional(),
      cnpj: z.string().optional().nullable(),
      owner_name: z.string().optional().nullable(),
      email: z.string().email().optional(),
      phone: z.string().optional().nullable(),
      address: z.string().optional().nullable(),
      logo_url: z.string().optional().nullable(),
      description: z.string().optional().nullable(),
      social_links: z.record(z.any()).optional().nullable(),
      business_hours: z.record(z.any()).optional().nullable(),
    });
    const data = schema.parse(req.body);

    // status NÃO é alterável aqui (controlo de acesso é exclusivo do ADM).
    const patch = { updated_at: new Date() };
    ['name', 'cnpj', 'owner_name', 'email', 'phone', 'address', 'logo_url', 'description'].forEach((k) => {
      if (data[k] !== undefined) patch[k] = data[k];
    });
    if (data.social_links !== undefined) patch.social_links = JSON.stringify(data.social_links || {});
    if (data.business_hours !== undefined) patch.business_hours = JSON.stringify(data.business_hours || {});

    await knex('marmorarias').where({ id: marmoraria_id }).update(patch);
    const m = await knex('marmorarias').where({ id: marmoraria_id }).first();
    res.status(200).json({ success: true, data: withProfileJson(m) });
  }

  // Onboarding de um novo tenant: cria a marmoraria + o utilizador-dono (login)
  // + (opcional) subscreve um plano e regista o pagamento — tudo numa transação.
  async store(req, res) {
    const schema = z.object({
      name: z.string().min(2),
      cnpj: z.string().optional().nullable(),
      owner_name: z.string().optional().nullable(),
      email: z.string().email(),          // e-mail de contacto da marmoraria
      phone: z.string().optional().nullable(),
      address: z.string().optional().nullable(),
      status: z.enum(['ACTIVE', 'BLOCKED', 'TRIAL']).optional(),
      owner_email: z.string().email(),    // login do dono
      owner_password: z.string().min(6),
      plan_id: z.string().optional().nullable(),
    });

    const data = schema.parse(req.body);

    const existingUser = await knex('users').where({ email: data.owner_email }).first();
    if (existingUser) throw new AppError('Já existe um utilizador com este e-mail de login', 409);

    const marmorariaId = randomUUID();
    const hashedPassword = await bcrypt.hash(data.owner_password, 10);

    const plan = data.plan_id
      ? await knex('plans').where({ id: data.plan_id }).first()
      : null;

    await knex.transaction(async (trx) => {
      await trx('marmorarias').insert({
        id: marmorariaId,
        name: data.name,
        cnpj: data.cnpj || null,
        owner_name: data.owner_name || null,
        email: data.email,
        phone: data.phone || null,
        address: data.address || null,
        status: data.status || (plan ? 'ACTIVE' : 'TRIAL'),
      });

      await trx('users').insert({
        id: randomUUID(),
        name: data.owner_name || data.name,
        email: data.owner_email,
        password: hashedPassword,
        role: 'USER',
        marmoraria_id: marmorariaId,
        is_active: true,
      });

      if (plan) {
        const subscriptionId = randomUUID();
        const endDate = new Date(Date.now() + Number(plan.duration_days || 30) * 86400000);
        await trx('subscriptions').insert({
          id: subscriptionId,
          marmoraria_id: marmorariaId,
          plan_id: plan.id,
          start_date: new Date(),
          end_date: endDate,
          status: 'ACTIVE',
        });
        await trx('payments').insert({
          id: randomUUID(),
          marmoraria_id: marmorariaId,
          subscription_id: subscriptionId,
          amount: Number(plan.price || 0),
          payment_method: 'MANUAL',
          status: 'COMPLETED',
        });
      }
    });

    const marmoraria = await knex('marmorarias').where({ id: marmorariaId }).first();
    res.status(201).json({ success: true, data: marmoraria });
  }

  async index(req, res) {
    const marmorarias = await knex('marmorarias')
      .where('deleted_at', null)
      .orderBy('created_at', 'desc');

    res.status(200).json({
      success: true,
      data: marmorarias
    });
  }

  async show(req, res) {
    const { id } = req.params;
    const marmoraria = await knex('marmorarias')
      .where({ id })
      .andWhere('deleted_at', null)
      .first();

    if (!marmoraria) {
      throw new AppError('Marmoraria não encontrada', 404);
    }

    // Get active subscription
    const subscription = await knex('subscriptions')
      .where({ marmoraria_id: id, status: 'ACTIVE' })
      .first();

    res.status(200).json({
      success: true,
      data: {
        ...marmoraria,
        subscription
      }
    });
  }

  async updateStatus(req, res) {
    const { id } = req.params;
    const statusSchema = z.object({
      status: z.enum(['ACTIVE', 'BLOCKED', 'TRIAL'])
    });

    const { status } = statusSchema.parse(req.body);

    const marmoraria = await knex('marmorarias').where({ id }).first();
    if (!marmoraria) {
      throw new AppError('Marmoraria não encontrada', 404);
    }

    await knex('marmorarias').where({ id }).update({ status });

    res.status(200).json({
      success: true,
      message: `Status da marmoraria atualizado para ${status}`
    });
  }

  async destroy(req, res) {
    const { id } = req.params;
    
    const marmoraria = await knex('marmorarias').where({ id }).first();
    if (!marmoraria) {
      throw new AppError('Marmoraria não encontrada', 404);
    }

    await knex('marmorarias').where({ id }).update({ deleted_at: new Date() });

    res.status(200).json({
      success: true,
      message: 'Marmoraria removida com sucesso (Soft Delete)'
    });
  }
}

module.exports = new MarmorariaController();

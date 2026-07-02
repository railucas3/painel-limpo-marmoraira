const { randomUUID } = require('crypto');
const knex = require('../database');
const { z } = require('zod');
const AppError = require('../utils/AppError');

const planSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional().nullable(),
  price: z.coerce.number().min(0),
  duration_days: z.coerce.number().int().positive().optional(),
  features: z.record(z.any()).optional(),
  is_active: z.boolean().optional(),
});

class PlanController {
  async index(req, res) {
    const plans = await knex('plans')
      .where('deleted_at', null)
      .orderBy('price', 'asc');
    res.status(200).json({ success: true, data: plans });
  }

  async store(req, res) {
    const data = planSchema.parse(req.body);
    const id = randomUUID();
    await knex('plans').insert({
      id,
      name: data.name,
      description: data.description || null,
      price: data.price,
      duration_days: data.duration_days || 30,
      features: JSON.stringify(data.features || {}),
      is_active: data.is_active ?? true,
    });
    const plan = await knex('plans').where({ id }).first();
    res.status(201).json({ success: true, data: plan });
  }

  async update(req, res) {
    const { id } = req.params;
    const plan = await knex('plans').where({ id }).andWhere('deleted_at', null).first();
    if (!plan) throw new AppError('Plano não encontrado', 404);

    const data = planSchema.partial().parse(req.body);
    const patch = { ...data };
    if (data.features !== undefined) patch.features = JSON.stringify(data.features);

    await knex('plans').where({ id }).update({ ...patch, updated_at: new Date() });
    const updated = await knex('plans').where({ id }).first();
    res.status(200).json({ success: true, data: updated });
  }

  async destroy(req, res) {
    const { id } = req.params;
    const plan = await knex('plans').where({ id }).first();
    if (!plan) throw new AppError('Plano não encontrado', 404);
    await knex('plans').where({ id }).update({ deleted_at: new Date() });
    res.status(200).json({ success: true, message: 'Plano removido (soft delete)' });
  }
}

module.exports = new PlanController();

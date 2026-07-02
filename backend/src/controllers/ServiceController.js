const knex = require('../database');
const AppError = require('../utils/AppError');

class ServiceController {
  async index(req, res) {
    const { marmoraria_id } = req.user;
    const services = await knex('services')
      .where({ marmoraria_id })
      .orderBy('name', 'asc');

    res.status(200).json({ success: true, data: services });
  }

  async store(req, res) {
    const { marmoraria_id } = req.user;
    const { name, price } = req.body;

    if (!name || !String(name).trim()) {
      throw new AppError('O nome do serviço é obrigatório', 400);
    }

    const [service] = await knex('services').insert({
      name,
      price: Number(price) || 0,
      marmoraria_id
    }).returning('*');

    res.status(201).json({ success: true, data: service });
  }

  async update(req, res) {
    const { marmoraria_id } = req.user;
    const { id } = req.params;
    const { name, price } = req.body;

    const service = await knex('services').where({ id, marmoraria_id }).first();
    if (!service) throw new AppError('Serviço não encontrado', 404);

    if (name !== undefined && !String(name).trim()) {
      throw new AppError('O nome do serviço é obrigatório', 400);
    }

    const patch = { updated_at: knex.fn.now() };
    if (name !== undefined) patch.name = name;
    if (price !== undefined) patch.price = Number(price) || 0;

    await knex('services').where({ id, marmoraria_id }).update(patch);
    const updated = await knex('services').where({ id }).first();
    res.status(200).json({ success: true, data: updated });
  }

  async destroy(req, res) {
    const { marmoraria_id } = req.user;
    const { id } = req.params;

    const service = await knex('services').where({ id, marmoraria_id }).first();
    if (!service) throw new AppError('Serviço não encontrado', 404);

    await knex('services').where({ id, marmoraria_id }).del();
    res.status(200).json({ success: true, message: 'Serviço removido com sucesso' });
  }
}

module.exports = new ServiceController();

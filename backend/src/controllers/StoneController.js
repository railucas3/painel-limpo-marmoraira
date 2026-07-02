const knex = require('../database');
const AppError = require('../utils/AppError');

class StoneController {
  async index(req, res) {
    const { marmoraria_id } = req.user;
    const stones = await knex('stones')
      .where({ marmoraria_id })
      .andWhere('deleted_at', null)
      .orderBy('name', 'asc');

    res.status(200).json({ success: true, data: stones });
  }

  async store(req, res) {
    const { marmoraria_id } = req.user;
    const { name, type, price, thickness, color } = req.body;

    if (!name || !String(name).trim()) {
      throw new AppError('O nome da pedra é obrigatório', 400);
    }

    const [stone] = await knex('stones').insert({
      name,
      type,
      price: Number(price) || 0,
      thickness,
      color,
      marmoraria_id
    }).returning('*');

    res.status(201).json({ success: true, data: stone });
  }

  async update(req, res) {
    const { marmoraria_id } = req.user;
    const { id } = req.params;
    const { name, type, price, thickness, color } = req.body;

    const stone = await knex('stones').where({ id, marmoraria_id }).andWhere('deleted_at', null).first();
    if (!stone) throw new AppError('Pedra não encontrada', 404);

    if (name !== undefined && !String(name).trim()) {
      throw new AppError('O nome da pedra é obrigatório', 400);
    }

    const patch = { updated_at: knex.fn.now() };
    if (name !== undefined) patch.name = name;
    if (type !== undefined) patch.type = type;
    if (price !== undefined) patch.price = Number(price) || 0;
    if (thickness !== undefined) patch.thickness = thickness;
    if (color !== undefined) patch.color = color;

    await knex('stones').where({ id, marmoraria_id }).update(patch);
    const updated = await knex('stones').where({ id }).first();
    res.status(200).json({ success: true, data: updated });
  }

  // Soft delete: preserva o histórico de orçamentos que referenciam a pedra.
  async destroy(req, res) {
    const { marmoraria_id } = req.user;
    const { id } = req.params;

    const stone = await knex('stones').where({ id, marmoraria_id }).andWhere('deleted_at', null).first();
    if (!stone) throw new AppError('Pedra não encontrada', 404);

    await knex('stones').where({ id, marmoraria_id }).update({ deleted_at: knex.fn.now() });
    res.status(200).json({ success: true, message: 'Pedra removida com sucesso' });
  }
}

module.exports = new StoneController();

const knex = require('../database');

/**
 * Clientes derivados dos orçamentos (não há tabela dedicada nesta fase).
 * Agrega por nome do cliente, retornando contatos, nº de orçamentos e total.
 */
class ClientController {
  async index(req, res) {
    const { marmoraria_id } = req.user;
    const quotes = await knex('quotes').where({ marmoraria_id }).orderBy('created_at', 'desc');

    const map = new Map();
    for (const q of quotes) {
      const key = (q.client || 'Sem nome').trim().toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          name: q.client || 'Sem nome',
          email: q.client_email || '',
          phone: q.client_phone || '',
          address: q.client_address || '',
          quotes_count: 0,
          total: 0,
          last_quote_at: q.created_at,
          statuses: {},
        });
      }
      const c = map.get(key);
      c.quotes_count += 1;
      c.total += Number(q.total || 0);
      // Quotes vêm em ordem desc → preenche o contato mais recente disponível.
      if (!c.email && q.client_email) c.email = q.client_email;
      if (!c.phone && q.client_phone) c.phone = q.client_phone;
      if (!c.address && q.client_address) c.address = q.client_address;
      const st = q.status || 'PENDENTE';
      c.statuses[st] = (c.statuses[st] || 0) + 1;
    }

    const clients = Array.from(map.values()).sort((a, b) => b.total - a.total);
    res.status(200).json({ success: true, data: clients });
  }
}

module.exports = new ClientController();

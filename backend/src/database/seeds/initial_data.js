const bcrypt = require('bcrypt');

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> } 
 */
exports.seed = async function(knex) {
  // Deletes ALL existing entries (ordem respeita as dependências; o SQLite não
  // aplica ON DELETE CASCADE por omissão, por isso limpamos tudo explicitamente).
  await knex('quote_items').del();
  await knex('quotes').del();
  await knex('services').del();
  await knex('stones').del();
  await knex('audit_logs').del();
  await knex('refresh_tokens').del();
  await knex('payments').del();
  await knex('subscriptions').del();
  await knex('users').del();
  await knex('plans').del();
  await knex('marmorarias').del();
  await knex('system_settings').del();

  // Initial System Settings
  await knex('system_settings').insert([
    {
      maintenance_mode: false,
      contact_email: 'admin@marmoraria.com',
      features_config: JSON.stringify({ allow_trial: true })
    }
  ]);

  // Initial Plan
  const [plan] = await knex('plans').insert([
    {
      name: 'Plano Profissional',
      description: 'Acesso completo ao sistema de orçamentos',
      price: 99.90,
      duration_days: 30,
      features: JSON.stringify({ quotes: 'unlimited', users: 5 }),
      is_active: true
    }
  ]).returning('*');

  // Super Admin
  const hashedPassword = await bcrypt.hash('admin123', 10);
  await knex('users').insert([
    {
      name: 'Super Admin',
      email: 'admin@marmoraria.com',
      password: hashedPassword,
      role: 'SUPER_ADMIN',
      is_active: true
    }
  ]);

  // Example Marmoraria and User
  const [marmoraria] = await knex('marmorarias').insert([
    {
      name: 'Marmoraria Modelo',
      cnpj: '12345678000199',
      owner_name: 'João Silva',
      email: 'contato@marmoraria-modelo.com',
      status: 'ACTIVE'
    }
  ]).returning('*');

  const userPassword = await bcrypt.hash('user123', 10);
  await knex('users').insert([
    {
      name: 'Operador Modelo',
      email: 'operador@marmoraria-modelo.com',
      password: userPassword,
      role: 'USER',
      marmoraria_id: marmoraria.id,
      is_active: true
    }
  ]);

  // Initial Subscription for the example marmoraria
  await knex('subscriptions').insert([
    {
      marmoraria_id: marmoraria.id,
      plan_id: plan.id,
      start_date: knex.fn.now(),
      end_date: knex.raw("datetime('now', '+30 days')"),
      status: 'ACTIVE'
    }
  ]);

  // Catálogo inicial de pedras (preço por m²) — sem isto, o orçamento abre com a
  // lista de materiais vazia e não é possível criar nenhuma proposta.
  await knex('stones').insert([
    { name: 'Granito Preto São Gabriel', type: 'Granito', price: 750.00, thickness: '2cm', color: 'Preto', marmoraria_id: marmoraria.id },
    { name: 'Granito Branco Siena', type: 'Granito', price: 620.00, thickness: '2cm', color: 'Branco', marmoraria_id: marmoraria.id },
    { name: 'Mármore Branco Espírito Santo', type: 'Mármore', price: 980.00, thickness: '2cm', color: 'Branco', marmoraria_id: marmoraria.id },
    { name: 'Quartzo Calacatta', type: 'Quartzo', price: 1450.00, thickness: '2cm', color: 'Branco', marmoraria_id: marmoraria.id },
    { name: 'Silestone Cinza', type: 'Sintética', price: 1180.00, thickness: '2cm', color: 'Cinza', marmoraria_id: marmoraria.id }
  ]);

  // Catálogo inicial de serviços extras (preço fixo).
  await knex('services').insert([
    { name: 'Instalação', price: 250.00, marmoraria_id: marmoraria.id },
    { name: 'Polimento', price: 80.00, marmoraria_id: marmoraria.id },
    { name: 'Transporte', price: 150.00, marmoraria_id: marmoraria.id }
  ]);
};

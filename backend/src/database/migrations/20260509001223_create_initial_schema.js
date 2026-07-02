/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema
    .createTable('system_settings', (table) => {
      table.uuid('id').primary().defaultTo(knex.fn.uuid ? knex.fn.uuid() : knex.raw('(lower(hex(randomblob(4))) || "-" || lower(hex(randomblob(2))) || "-4" || substr(lower(hex(randomblob(2))),2) || "-" || substr("89ab",abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || "-" || lower(hex(randomblob(6))))'));
      table.boolean('maintenance_mode').defaultTo(false);
      table.string('contact_email');
      table.jsonb('features_config').defaultTo('{}');
      table.timestamps(true, true);
    })
    .createTable('marmorarias', (table) => {
      table.uuid('id').primary().defaultTo(knex.fn.uuid ? knex.fn.uuid() : knex.raw('(lower(hex(randomblob(4))) || "-" || lower(hex(randomblob(2))) || "-4" || substr(lower(hex(randomblob(2))),2) || "-" || substr("89ab",abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || "-" || lower(hex(randomblob(6))))'));
      table.string('name').notNullable();
      table.string('cnpj').unique();
      table.string('owner_name');
      table.string('email').unique().notNullable();
      table.string('phone');
      table.string('address');
      table.enum('status', ['ACTIVE', 'BLOCKED', 'TRIAL']).defaultTo('TRIAL');
      table.timestamp('deleted_at');
      table.timestamps(true, true);
    })
    .createTable('plans', (table) => {
      table.uuid('id').primary().defaultTo(knex.fn.uuid ? knex.fn.uuid() : knex.raw('(lower(hex(randomblob(4))) || "-" || lower(hex(randomblob(2))) || "-4" || substr(lower(hex(randomblob(2))),2) || "-" || substr("89ab",abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || "-" || lower(hex(randomblob(6))))'));
      table.string('name').notNullable();
      table.string('description');
      table.decimal('price', 10, 2).notNullable();
      table.integer('duration_days').defaultTo(30);
      table.jsonb('features').defaultTo('{}');
      table.boolean('is_active').defaultTo(true);
      table.timestamp('deleted_at');
      table.timestamps(true, true);
    })
    .createTable('users', (table) => {
      table.uuid('id').primary().defaultTo(knex.fn.uuid ? knex.fn.uuid() : knex.raw('(lower(hex(randomblob(4))) || "-" || lower(hex(randomblob(2))) || "-4" || substr(lower(hex(randomblob(2))),2) || "-" || substr("89ab",abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || "-" || lower(hex(randomblob(6))))'));
      table.string('name').notNullable();
      table.string('email').unique().notNullable();
      table.string('password').notNullable();
      table.enum('role', ['USER', 'SUPER_ADMIN']).notNullable();
      table.uuid('marmoraria_id').references('id').inTable('marmorarias').onDelete('SET NULL');
      table.boolean('is_active').defaultTo(true);
      table.timestamp('deleted_at');
      table.timestamps(true, true);
    })
    .createTable('subscriptions', (table) => {
      table.uuid('id').primary().defaultTo(knex.fn.uuid ? knex.fn.uuid() : knex.raw('(lower(hex(randomblob(4))) || "-" || lower(hex(randomblob(2))) || "-4" || substr(lower(hex(randomblob(2))),2) || "-" || substr("89ab",abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || "-" || lower(hex(randomblob(6))))'));
      table.uuid('marmoraria_id').references('id').inTable('marmorarias').onDelete('CASCADE');
      table.uuid('plan_id').references('id').inTable('plans');
      table.timestamp('start_date').defaultTo(knex.fn.now());
      table.timestamp('end_date');
      table.enum('status', ['ACTIVE', 'EXPIRED', 'CANCELLED']).defaultTo('ACTIVE');
      table.timestamp('deleted_at');
      table.timestamps(true, true);
    })
    .createTable('payments', (table) => {
      table.uuid('id').primary().defaultTo(knex.fn.uuid ? knex.fn.uuid() : knex.raw('(lower(hex(randomblob(4))) || "-" || lower(hex(randomblob(2))) || "-4" || substr(lower(hex(randomblob(2))),2) || "-" || substr("89ab",abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || "-" || lower(hex(randomblob(6))))'));
      table.uuid('marmoraria_id').references('id').inTable('marmorarias');
      table.uuid('subscription_id').references('id').inTable('subscriptions');
      table.decimal('amount', 10, 2).notNullable();
      table.string('payment_method');
      table.string('transaction_id');
      table.enum('status', ['PENDING', 'COMPLETED', 'FAILED', 'REFUNDED']).defaultTo('PENDING');
      table.timestamps(true, true);
    })
    .createTable('refresh_tokens', (table) => {
      table.uuid('id').primary().defaultTo(knex.fn.uuid ? knex.fn.uuid() : knex.raw('(lower(hex(randomblob(4))) || "-" || lower(hex(randomblob(2))) || "-4" || substr(lower(hex(randomblob(2))),2) || "-" || substr("89ab",abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || "-" || lower(hex(randomblob(6))))'));
      table.string('token').notNullable().unique();
      table.uuid('user_id').references('id').inTable('users').onDelete('CASCADE');
      table.timestamp('expires_at').notNullable();
      table.timestamps(true, true);
    })
    .createTable('audit_logs', (table) => {
      table.uuid('id').primary().defaultTo(knex.fn.uuid ? knex.fn.uuid() : knex.raw('(lower(hex(randomblob(4))) || "-" || lower(hex(randomblob(2))) || "-4" || substr(lower(hex(randomblob(2))),2) || "-" || substr("89ab",abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || "-" || lower(hex(randomblob(6))))'));
      table.uuid('user_id').references('id').inTable('users').onDelete('SET NULL');
      table.string('action').notNullable();
      table.string('resource');
      table.uuid('resource_id');
      table.jsonb('details');
      table.string('ip_address');
      table.timestamps(true, true);
    })
    .createTable('stones', (table) => {
      table.uuid('id').primary().defaultTo(knex.fn.uuid ? knex.fn.uuid() : knex.raw('(lower(hex(randomblob(4))) || "-" || lower(hex(randomblob(2))) || "-4" || substr(lower(hex(randomblob(2))),2) || "-" || substr("89ab",abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || "-" || lower(hex(randomblob(6))))'));
      table.string('name').notNullable();
      table.string('type');
      table.decimal('price', 10, 2).defaultTo(0);
      table.string('thickness');
      table.string('color');
      table.uuid('marmoraria_id').references('id').inTable('marmorarias').onDelete('CASCADE');
      table.timestamp('deleted_at');
      table.timestamps(true, true);
    })
    .createTable('services', (table) => {
      table.uuid('id').primary().defaultTo(knex.fn.uuid ? knex.fn.uuid() : knex.raw('(lower(hex(randomblob(4))) || "-" || lower(hex(randomblob(2))) || "-4" || substr(lower(hex(randomblob(2))),2) || "-" || substr("89ab",abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || "-" || lower(hex(randomblob(6))))'));
      table.string('name').notNullable();
      table.decimal('price', 10, 2).defaultTo(0);
      table.uuid('marmoraria_id').references('id').inTable('marmorarias').onDelete('CASCADE');
      table.timestamps(true, true);
    })
    .createTable('quotes', (table) => {
      table.uuid('id').primary().defaultTo(knex.fn.uuid ? knex.fn.uuid() : knex.raw('(lower(hex(randomblob(4))) || "-" || lower(hex(randomblob(2))) || "-4" || substr(lower(hex(randomblob(2))),2) || "-" || substr("89ab",abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || "-" || lower(hex(randomblob(6))))'));
      table.string('client').notNullable();
      table.string('client_email');
      table.string('client_phone');
      table.string('client_address');
      table.string('payment_term');
      table.uuid('stone_id').references('id').inTable('stones');
      table.decimal('largura', 10, 2);
      table.decimal('altura', 10, 2);
      table.decimal('tira_americana', 10, 2).defaultTo(0);
      table.decimal('area_seca', 10, 2).defaultTo(0);
      table.decimal('area_molhada', 10, 2).defaultTo(0);
      table.decimal('area_total', 10, 2);
      table.decimal('stone_total', 10, 2);
      table.decimal('services_total', 10, 2);
      table.decimal('subtotal', 10, 2);
      table.decimal('discount', 10, 2).defaultTo(0);
      table.decimal('total', 10, 2);
      table.enum('status', ['PENDENTE', 'APROVADO', 'NEGOCIANDO', 'FINALIZADO', 'CANCELADO']).defaultTo('PENDENTE');
      table.uuid('marmoraria_id').references('id').inTable('marmorarias').onDelete('CASCADE');
      table.timestamps(true, true);
    });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema
    .dropTableIfExists('quotes')
    .dropTableIfExists('services')
    .dropTableIfExists('stones')
    .dropTableIfExists('audit_logs')
    .dropTableIfExists('refresh_tokens')
    .dropTableIfExists('payments')
    .dropTableIfExists('subscriptions')
    .dropTableIfExists('users')
    .dropTableIfExists('plans')
    .dropTableIfExists('marmorarias')
    .dropTableIfExists('system_settings');
};

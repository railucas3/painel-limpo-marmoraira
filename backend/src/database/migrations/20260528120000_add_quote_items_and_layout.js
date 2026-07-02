/**
 * Persistência do desenho do orçamento (corrige o gap crítico).
 * - quotes.layout_data: jsonb com { layoutPieces, layoutConfirmed, service_ids }
 * - quote_items: 1 orçamento → N peças, cada uma com o canvas completo em jsonb.
 *
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = async function (knex) {
  await knex.schema.alterTable('quotes', (table) => {
    table.jsonb('layout_data');
    table.integer('items_count').defaultTo(1);
  });

  await knex.schema.createTable('quote_items', (table) => {
    table.uuid('id').primary();
    table.uuid('quote_id').references('id').inTable('quotes').onDelete('CASCADE');
    table.integer('position').defaultTo(0);
    table.uuid('stone_id').references('id').inTable('stones');
    table.decimal('largura', 10, 2);
    table.decimal('altura', 10, 2);
    table.decimal('tira_americana', 10, 2).defaultTo(0);
    // canvasElements, serviceDrawings, technicalServices e campos auxiliares (frontao_*, saia_*, borda_*)
    table.jsonb('item_data');
    table.timestamps(true, true);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('quote_items');
  await knex.schema.alterTable('quotes', (table) => {
    table.dropColumn('layout_data');
    table.dropColumn('items_count');
  });
};

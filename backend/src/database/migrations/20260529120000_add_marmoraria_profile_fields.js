/**
 * Campos de perfil da marmoraria (logo, descrição, redes sociais, horário).
 * Os campos name/cnpj/owner_name/email/phone/address já existem no schema inicial.
 *
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = async function (knex) {
  await knex.schema.alterTable('marmorarias', (table) => {
    table.text('logo_url');
    table.text('description');
    table.jsonb('social_links');   // { instagram, facebook, whatsapp, website }
    table.jsonb('business_hours');  // { seg: "08:00-18:00", ... }
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = async function (knex) {
  await knex.schema.alterTable('marmorarias', (table) => {
    table.dropColumn('logo_url');
    table.dropColumn('description');
    table.dropColumn('social_links');
    table.dropColumn('business_hours');
  });
};

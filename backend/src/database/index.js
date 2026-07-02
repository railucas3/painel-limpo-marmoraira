const knex = require('knex');
const knexConfig = require('../../knexfile');

// No app desktop (Electron empacotado) o main.js define DATABASE_PATH e exige
// SQLite local, mesmo com NODE_ENV=production. O perfil 'development' usa sqlite
// com o filename vindo de DATABASE_PATH; 'production' (pg) fica para servidor real.
let environment = process.env.NODE_ENV || 'development';
if (process.env.DATABASE_PATH) {
  environment = 'development';
}
const connection = knex(knexConfig[environment]);

module.exports = connection;

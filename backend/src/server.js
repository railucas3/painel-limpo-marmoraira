const app = require('./app');
const knex = require('./database');

// Segurança: o JWT_SECRET de exemplo não pode ir para produção (assinaria tokens
// com um segredo público e conhecido). Em produção, aborta; fora dela, avisa.
const WEAK_SECRETS = [undefined, '', 'your_jwt_secret_key_here', 'secret', 'changeme'];
if (WEAK_SECRETS.includes(process.env.JWT_SECRET)) {
  const msg = 'JWT_SECRET ausente ou inseguro (valor de exemplo). Defina um segredo forte no .env.';
  if (process.env.NODE_ENV === 'production') {
    console.error(`FATAL: ${msg}`);
    process.exit(1);
  }
  console.warn(`AVISO: ${msg}`);
}

const PORT = process.env.PORT || 3001;

// No app empacotado (Electron) a instalação começa sem tabelas: aplicamos as
// migrations (e o seed, se o banco estiver vazio) antes de aceitar pedidos.
async function bootstrapDatabase() {
  if (process.env.RUN_MIGRATIONS_ON_BOOT !== 'true') return;
  await knex.migrate.latest();
  const hasUser = await knex('users').first().catch(() => null);
  if (!hasUser) {
    try {
      await knex.seed.run();
      console.log('Seed inicial aplicado (banco vazio).');
    } catch (err) {
      console.warn('Falha ao aplicar seed inicial:', err.message);
    }
  }
}

async function start() {
  try {
    await bootstrapDatabase();
  } catch (err) {
    console.error('FATAL: falha ao preparar a base de dados:', err.message);
    process.exit(1);
  }

  const server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    if (process.send) process.send('backend-ready'); // sinaliza o Electron (utilityProcess)
  });

  process.on('unhandledRejection', (err) => {
    console.log('UNHANDLED REJECTION! 💥 Shutting down...');
    console.log(err.name, err.message);
    server.close(() => {
      process.exit(1);
    });
  });

  process.on('uncaughtException', (err) => {
    console.log('UNCAUGHT EXCEPTION! 💥 Shutting down...');
    console.log(err.name, err.message);
    process.exit(1);
  });
}

start();

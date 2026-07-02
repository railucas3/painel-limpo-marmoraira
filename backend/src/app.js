require('express-async-errors');
require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const errorHandler = require('./middlewares/errorHandler');
const AppError = require('./utils/AppError');

const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const userRoutes = require('./routes/userRoutes');
const marmorariaRoutes = require('./routes/marmorariaRoutes');

const app = express();

// Middlewares
app.use(cors({
  origin: [process.env.FRONTEND_URL, process.env.ADMIN_FRONTEND_URL],
  credentials: true
}));
app.use(express.json());

// Rate limiting (desativado em ambiente de teste para não estrangular a suíte;
// o limiter específico de login continua ativo e é testado à parte).
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again after 15 minutes',
  skip: () => process.env.NODE_ENV === 'test',
});
app.use('/api/', limiter);

// Health check
app.get('/health', (req, res) => {
  res.status(200).json({ success: true, status: 'OK' });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/users', userRoutes);
app.use('/api/marmoraria', marmorariaRoutes);

// 404 apenas para rotas de API não encontradas (deixa as rotas do SPA passarem).
app.all('/api/*', (req, res, next) => {
  next(new AppError(`Can't find ${req.originalUrl} on this server!`, 404));
});

// Em produção empacotada (Electron), o próprio backend serve o frontend já
// compilado — mesma origem (sem CORS), BrowserRouter funciona e os assets em '/'
// resolvem. Ativado por SERVE_FRONTEND=true; em dev/test fica desligado.
if (process.env.SERVE_FRONTEND === 'true') {
  const frontendDist = process.env.FRONTEND_DIST || path.resolve(__dirname, '..', '..', 'frontend', 'dist');
  app.use(express.static(frontendDist));
  app.get('*', (req, res) => res.sendFile(path.join(frontendDist, 'index.html')));
}

// Global error handler
app.use(errorHandler);

module.exports = app;

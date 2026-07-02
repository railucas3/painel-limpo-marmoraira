const jwt = require('jsonwebtoken');
const knex = require('../database');
const AppError = require('../utils/AppError');

const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    throw new AppError('Token não fornecido', 401);
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    const user = await knex('users')
      .where({ id: decoded.id })
      .andWhere('deleted_at', null)
      .first();

    if (!user || !user.is_active) {
      throw new AppError('Usuário inválido ou inativo', 401);
    }

    req.user = user;
    next();
  } catch (err) {
    throw new AppError('Token inválido ou expirado', 401);
  }
};

const isSuperAdmin = (req, res, next) => {
  if (req.user.role !== 'SUPER_ADMIN') {
    throw new AppError('Acesso negado: Requer privilégios de Super Admin', 403);
  }
  next();
};

const checkMarmorariaStatus = async (req, res, next) => {
  if (req.user.role === 'SUPER_ADMIN') {
    return next();
  }

  if (!req.user.marmoraria_id) {
    throw new AppError('Usuário não vinculado a uma marmoraria', 403);
  }

  const marmoraria = await knex('marmorarias')
    .where({ id: req.user.marmoraria_id })
    .first();

  if (!marmoraria || marmoraria.status === 'BLOCKED') {
    throw new AppError('Acesso bloqueado: Marmoraria inativa ou bloqueada', 403);
  }

  next();
};

const checkMaintenanceMode = async (req, res, next) => {
  if (req.user && req.user.role === 'SUPER_ADMIN') {
    return next();
  }

  const settings = await knex('system_settings').first();
  if (settings && settings.maintenance_mode) {
    throw new AppError('Sistema em manutenção. Tente novamente mais tarde.', 503);
  }

  next();
};

module.exports = {
  authenticateToken,
  isSuperAdmin,
  checkMarmorariaStatus,
  checkMaintenanceMode
};

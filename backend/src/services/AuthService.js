const { randomUUID } = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const knex = require('../database');
const AppError = require('../utils/AppError');

class AuthService {
  async generateTokens(user) {
    const accessToken = jwt.sign(
      { id: user.id, role: user.role, marmoraria_id: user.marmoraria_id },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_ACCESS_TOKEN_EXPIRATION }
    );

    // jti aleatório: garante que dois logins do mesmo utilizador no MESMO segundo
    // geram refresh tokens distintos (senão o iat idêntico colide na constraint UNIQUE).
    const refreshToken = jwt.sign(
      { id: user.id, jti: randomUUID() },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_REFRESH_TOKEN_EXPIRATION }
    );

    // Save refresh token to DB
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

    await knex('refresh_tokens').insert({
      token: refreshToken,
      user_id: user.id,
      expires_at: expiresAt
    });

    return { accessToken, refreshToken };
  }

  async login(email, password, requestedRole) {
    const user = await knex('users')
      .where({ email })
      .andWhere('deleted_at', null)
      .first();

    if (!user) {
      throw new AppError('Credenciais inválidas', 401);
    }

    if (!user.is_active) {
      throw new AppError('Usuário inativo', 403);
    }

    if (requestedRole && user.role !== requestedRole) {
      throw new AppError('Acesso negado para esta função', 403);
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new AppError('Credenciais inválidas', 401);
    }

    // Check marmoraria status if user is not SUPER_ADMIN
    if (user.role === 'USER') {
      const marmoraria = await knex('marmorarias')
        .where({ id: user.marmoraria_id })
        .first();
      
      if (!marmoraria || marmoraria.status === 'BLOCKED') {
        throw new AppError('Marmoraria bloqueada ou inexistente', 403);
      }
    }

    const tokens = await this.generateTokens(user);

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        marmoraria_id: user.marmoraria_id
      },
      ...tokens
    };
  }

  async refresh(token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      const storedToken = await knex('refresh_tokens')
        .where({ token, user_id: decoded.id })
        .first();

      if (!storedToken || new Date() > new Date(storedToken.expires_at)) {
        throw new AppError('Refresh token inválido ou expirado', 401);
      }

      const user = await knex('users').where({ id: decoded.id }).first();
      if (!user || !user.is_active) {
        throw new AppError('Usuário inválido ou inativo', 401);
      }

      const tokens = await this.generateTokens(user);

      // Remove old refresh token
      await knex('refresh_tokens').where({ token }).del();

      return tokens;
    } catch (err) {
      throw new AppError('Não autorizado', 401);
    }
  }

  async logout(token) {
    await knex('refresh_tokens').where({ token }).del();
  }

  async logoutAll(userId) {
    await knex('refresh_tokens').where({ user_id: userId }).del();
  }
}

module.exports = new AuthService();

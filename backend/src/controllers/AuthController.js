const AuthService = require('../services/AuthService');
const { z } = require('zod');
const { logAction } = require('../utils/auditLogger');

class AuthController {
  async login(req, res) {
    const loginSchema = z.object({
      email: z.string().email(),
      password: z.string().min(6),
      role: z.enum(['USER', 'SUPER_ADMIN']).optional()
    });

    const { email, password, role } = loginSchema.parse(req.body);

    const data = await AuthService.login(email, password, role);

    await logAction({
      userId: data.user.id,
      action: 'LOGIN',
      ipAddress: req.ip
    });

    res.status(200).json({
      success: true,
      data
    });
  }

  async refresh(req, res) {
    const refreshSchema = z.object({
      refreshToken: z.string()
    });

    const { refreshToken } = refreshSchema.parse(req.body);

    const tokens = await AuthService.refresh(refreshToken);

    res.status(200).json({
      success: true,
      data: tokens
    });
  }

  async logout(req, res) {
    const logoutSchema = z.object({
      refreshToken: z.string()
    });

    const { refreshToken } = logoutSchema.parse(req.body);

    await AuthService.logout(refreshToken);

    res.status(200).json({
      success: true,
      message: 'Logout realizado com sucesso'
    });
  }
}

module.exports = new AuthController();

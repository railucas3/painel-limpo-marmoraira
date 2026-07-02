const { Router } = require('express');
const rateLimit = require('express-rate-limit');
const AuthController = require('../controllers/AuthController');

const router = Router();

// Proteção contra força-bruta: máx. 8 tentativas falhadas de login / 15 min por IP.
// skipSuccessfulRequests => logins bem-sucedidos não contam para o limite.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 8,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Demasiadas tentativas de login. Tente novamente em 15 minutos.' },
});

router.post('/login', loginLimiter, AuthController.login);
router.post('/refresh', AuthController.refresh);
router.post('/logout', AuthController.logout);

module.exports = router;

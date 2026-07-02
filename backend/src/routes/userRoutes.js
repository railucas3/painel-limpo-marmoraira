const { Router } = require('express');
const UserController = require('../controllers/UserController');
const { authenticateToken, checkMaintenanceMode, checkMarmorariaStatus } = require('../middlewares/authMiddleware');

const router = Router();

router.use(authenticateToken);
router.use(checkMaintenanceMode);
router.use(checkMarmorariaStatus);

router.get('/profile', UserController.profile);

module.exports = router;

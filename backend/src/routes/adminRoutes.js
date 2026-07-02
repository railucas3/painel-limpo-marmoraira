const { Router } = require('express');
const AdminController = require('../controllers/AdminController');
const MarmorariaController = require('../controllers/MarmorariaController');
const PlanController = require('../controllers/PlanController');
const { authenticateToken, isSuperAdmin } = require('../middlewares/authMiddleware');

const router = Router();

// All routes here require Super Admin
router.use(authenticateToken);
router.use(isSuperAdmin);

// Dashboard & Settings
router.get('/stats', AdminController.getDashboardStats);
router.get('/settings', AdminController.getSystemSettings);
router.put('/settings', AdminController.updateSystemSettings);
router.get('/logs', AdminController.getAuditLogs);

// Marmorarias Management
router.get('/marmorarias', MarmorariaController.index);
router.post('/marmorarias', MarmorariaController.store);
router.get('/marmorarias/:id', MarmorariaController.show);
router.patch('/marmorarias/:id/status', MarmorariaController.updateStatus);
router.delete('/marmorarias/:id', MarmorariaController.destroy);

// Plans Management
router.get('/plans', PlanController.index);
router.post('/plans', PlanController.store);
router.put('/plans/:id', PlanController.update);
router.delete('/plans/:id', PlanController.destroy);

module.exports = router;

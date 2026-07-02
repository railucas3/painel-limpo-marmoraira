const { Router } = require('express');
const StoneController = require('../controllers/StoneController');
const ServiceController = require('../controllers/ServiceController');
const QuoteController = require('../controllers/QuoteController');
const ClientController = require('../controllers/ClientController');
const MarmorariaController = require('../controllers/MarmorariaController');
const { authenticateToken, checkMaintenanceMode, checkMarmorariaStatus } = require('../middlewares/authMiddleware');

const router = Router();

router.use(authenticateToken);
router.use(checkMaintenanceMode);
router.use(checkMarmorariaStatus);

// Stones
router.get('/stones', StoneController.index);
router.post('/stones', StoneController.store);
router.put('/stones/:id', StoneController.update);
router.delete('/stones/:id', StoneController.destroy);

// Services
router.get('/services', ServiceController.index);
router.post('/services', ServiceController.store);
router.put('/services/:id', ServiceController.update);
router.delete('/services/:id', ServiceController.destroy);

// Perfil da marmoraria
router.get('/profile', MarmorariaController.getOwnProfile);
router.put('/profile', MarmorariaController.updateOwnProfile);

// Quotes
router.get('/quotes', QuoteController.index);
router.post('/quotes', QuoteController.store);
router.post('/quotes/render-pdf', QuoteController.renderPdf);
router.post('/quotes/render-pdf-marmista', QuoteController.renderPdfMarmista);
router.get('/quotes/:id', QuoteController.show);
router.patch('/quotes/:id/status', QuoteController.updateStatus);
router.delete('/quotes/:id', QuoteController.destroy);

// Clientes (agregado a partir dos orçamentos)
router.get('/clients', ClientController.index);

module.exports = router;

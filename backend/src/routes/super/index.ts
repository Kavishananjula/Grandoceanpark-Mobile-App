import { Router } from 'express';
import { superAdminAuth } from '../../middleware/auth';

// Import sub-routers
const dashboardRouter = require('./dashboard').default || require('./dashboard');
const restaurantsRouter = require('./restaurants').default || require('./restaurants');
const analyticsRouter = require('./analytics').default || require('./analytics');
const commissionsRouter = require('./commissions').default || require('./commissions');
const ordersRouter = require('./orders').default || require('./orders');

// Note: These will be implemented or are placeholders
const customersRouter = Router().get('/', (req, res) => res.json({ message: 'Customers API coming soon' }));

const router = Router();

// Apply super admin protection to all sub-routes
router.use(superAdminAuth);

router.use('/dashboard', dashboardRouter);
router.use('/restaurants', restaurantsRouter);
router.use('/commissions', commissionsRouter);
router.use('/analytics', analyticsRouter);
router.use('/customers', customersRouter);
router.use('/orders', ordersRouter);

export default router;

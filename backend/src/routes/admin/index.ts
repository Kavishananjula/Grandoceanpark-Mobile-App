import { Router } from 'express';
import { restaurantAuth } from '../../middleware/auth';

// Import sub-routers
const ordersRouter = require('./orders').default || require('./orders');
const tablesRouter = require('./tables').default || require('./tables');
const posRouter = require('./pos').default || require('./pos');
const menuRouter = require('./menu').default || require('./menu');
const offersRouter = require('./offers').default || require('./offers');

// Placeholders for remaining modules
const dashboardRouter = Router().get('/', (req, res) => res.json({ message: 'Dashboard stats coming soon' }));
const kitchenRouter = Router().get('/', (req, res) => res.json({ message: 'KDS API coming soon' }));
const sessionsRouter = Router().get('/', (req, res) => res.json({ message: 'Sessions API coming soon' }));
const reportsRouter = Router().get('/', (req, res) => res.json({ message: 'Reports API coming soon' }));

const router = Router();
router.use(restaurantAuth);

router.use('/dashboard', dashboardRouter);
router.use('/orders', ordersRouter);
router.use('/kitchen', kitchenRouter);
router.use('/sessions', sessionsRouter);
router.use('/', menuRouter);
router.use('/tables', tablesRouter);
router.use('/pos', posRouter);
router.use('/reports', reportsRouter);
router.use('/offers', offersRouter);

export default router;

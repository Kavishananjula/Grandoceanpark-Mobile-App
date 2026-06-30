import { Router } from 'express';
import { customerAuth } from '../../middleware/auth';

// Import sub-routers
const ordersRouter = require('./orders').default || require('./orders');
const tablesRouter = require('./tables').default || require('./tables');

// Placeholders for remaining modules
const restaurantsRouter = require('./restaurants').default || require('./restaurants');
const homeRouter = Router().get('/', (req, res) => res.json({ message: 'Home data coming soon' }));
const menuRouter = Router().get('/', (req, res) => res.json({ message: 'Menu categories coming soon' }));
const favoritesRouter = Router().get('/', (req, res) => res.json({ message: 'Favorites API coming soon' }));
const offersRouter = Router().get('/', (req, res) => res.json({ message: 'Offers API coming soon' }));
const notificationsRouter = Router().get('/', (req, res) => res.json({ message: 'Notifications API coming soon' }));

const router = Router();

// Public routes (no auth needed)
router.use('/restaurants', restaurantsRouter);
router.use('/home', homeRouter);

// Protected routes (need customer auth)
router.use('/menu', menuRouter);
router.use('/orders', customerAuth, ordersRouter);
router.use('/tables', customerAuth, tablesRouter);
router.use('/favorites', customerAuth, favoritesRouter);
router.use('/offers', offersRouter);
router.use('/notifications', customerAuth, notificationsRouter);

export default router;

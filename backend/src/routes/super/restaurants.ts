import { Router } from 'express';
import bcrypt from 'bcrypt';
import prisma from '../../config/database';
import { generateUsername, generatePassword } from '../../services/credentialService';
import { emailService } from '../../services/emailService';

const router = Router();

// GET all restaurants with stats
router.get('/', async (req, res) => {
  try {
    const restaurants = await prisma.restaurant.findMany({
      include: {
        _count: {
          select: {
            orders: true,
            admins: true,
            tables: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Add aggregate statistics
    const withStats = await Promise.all(
      restaurants.map(async (r) => {
        const commissions = await prisma.commissionRecord.aggregate({
          where: { restaurantId: r.id },
          _sum: {
            commissionAmount: true,
            orderTotal: true,
            restaurantEarning: true,
          },
          _count: true,
        });

        return {
          ...r,
          stats: {
            totalOrders: commissions._count,
            totalRevenue: Number(commissions._sum.orderTotal) || 0,
            totalCommission: Number(commissions._sum.commissionAmount) || 0,
            totalRestaurantEarning: Number(commissions._sum.restaurantEarning) || 0,
          },
        };
      })
    );

    res.json({ restaurants: withStats });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch restaurants' });
  }
});

// POST create restaurant + auto-generate credentials
router.post('/', async (req, res) => {
  try {
    const {
      name, phone, email, address, city,
      commissionRate, serviceChargePercent,
      deliveryFee, openingTime, closingTime,
    } = req.body;

    const superAdmin = (req as any).superAdmin;

    // Generate unique slug
    const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`;

    // Auto-generate admin credentials
    const adminEmail = generateUsername(name);
    const adminPassword = generatePassword();
    const passwordHash = await bcrypt.hash(adminPassword, 12);

    // Create restaurant in DB
    const restaurant = await prisma.restaurant.create({
      data: {
        name,
        slug,
        phone,
        email,
        address,
        city,
        commissionRate: commissionRate || 10,
        serviceChargePercent: serviceChargePercent || 5,
        deliveryFee: deliveryFee || 150,
        openingTime: openingTime || '08:00',
        closingTime: closingTime || '22:00',
        adminUsername: adminEmail,
        adminTempPassword: adminPassword,
        createdBy: superAdmin.id,
      },
    });

    // Create linked admin account
    await prisma.restaurantAdmin.create({
      data: {
        restaurantId: restaurant.id,
        name: `${name} Admin`,
        email: adminEmail,
        passwordHash,
        role: 'owner',
      },
    });

    // Send onboarding email
    if (email) {
      await emailService.sendRestaurantCredentials({
        to: email,
        restaurantName: name,
        username: adminEmail,
        password: adminPassword,
        dashboardUrl: process.env.ADMIN_DASHBOARD_URL!,
      });

      await prisma.restaurant.update({
        where: { id: restaurant.id },
        data: { credentialsSent: true },
      });
    }

    res.status(201).json({
      success: true,
      restaurant,
      credentials: {
        email: adminEmail,
        password: adminPassword,
        dashboardUrl: process.env.ADMIN_DASHBOARD_URL,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to create restaurant' });
  }
});

// PUT update restaurant
router.put('/:id', async (req, res) => {
  try {
    const restaurant = await prisma.restaurant.update({
      where: { id: req.params.id },
      data: req.body,
    });
    res.json({ success: true, restaurant });
  } catch (error) {
    res.status(500).json({ error: 'Update failed' });
  }
});

// PUT toggle active status
router.put('/:id/toggle', async (req, res) => {
  try {
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: req.params.id },
    });
    const updated = await prisma.restaurant.update({
      where: { id: req.params.id },
      data: { isActive: !restaurant?.isActive },
    });
    res.json({ success: true, restaurant: updated });
  } catch (error) {
    res.status(500).json({ error: 'Toggle failed' });
  }
});

export default router;

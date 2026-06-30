import { Router } from 'express';
import prisma from '../../config/database';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

const router = Router();

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    const emailTrim = String(email).trim();
    // Match regardless of e.g. IsuruEats.lk vs isuruEats.lk (Prisma/Postgres default match is case-sensitive)
    const admin = await prisma.restaurantAdmin.findFirst({
      where: {
        isActive: true,
        email: { equals: emailTrim, mode: 'insensitive' },
      },
      include: {
        restaurant: true,
      },
    });

    if (!admin) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const isValid = await bcrypt.compare(password, admin.passwordHash);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Update last login
    await prisma.restaurantAdmin.update({
      where: { id: admin.id },
      data: { lastLogin: new Date() },
    });

    const token = jwt.sign(
      {
        id: admin.id,
        email: admin.email,
        restaurantId: admin.restaurantId,
        role: admin.role,
      },
      process.env.JWT_RESTAURANT_SECRET!,
      { expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as any }
    );

    res.json({
      success: true,
      token,
      admin: {
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        restaurant: {
          id: admin.restaurant.id,
          name: admin.restaurant.name,
          slug: admin.restaurant.slug,
          logo: admin.restaurant.logo,
          isOpen: admin.restaurant.isOpen,
        },
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Change password (first login)
router.post('/change-password', async (req, res) => {
  try {
    const { email, currentPassword, newPassword } = req.body;

    const admin = await prisma.restaurantAdmin.findFirst({
      where: { email: { equals: String(email).trim(), mode: 'insensitive' } },
    });
    if (!admin) return res.status(404).json({ error: 'Not found' });

    const isValid = await bcrypt.compare(currentPassword, admin.passwordHash);
    if (!isValid) return res.status(401).json({ error: 'Invalid current password' });

    const newHash = await bcrypt.hash(newPassword, 12);
    await prisma.restaurantAdmin.update({
      where: { id: admin.id },
      data: { passwordHash: newHash },
    });

    // Clear temp password from restaurant record if exists
    await prisma.restaurant.update({
      where: { id: admin.restaurantId },
      data: { adminTempPassword: null },
    });

    res.json({ success: true, message: 'Password changed successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to change password' });
  }
});

export default router;

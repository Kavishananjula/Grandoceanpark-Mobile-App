import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../config/database';

export interface AuthRequest extends Request {
  customer?: any;
  user?: any;
  admin?: any;
  restaurant?: any;
  restaurantAdmin?: any;
  superAdmin?: any;
}

// ── Customer Auth ──────────────────────────
export const customerAuth = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token || token === 'undefined' || token === 'null') {
    (req as any).customer = { id: undefined, name: 'Guest User' };
    return next();
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_CUSTOMER_SECRET!) as any;
    const customer = await prisma.customer.findUnique({
      where: { id: decoded.id, isActive: true },
    });
    if (!customer) return res.status(401).json({ error: 'Customer not found' });
    (req as any).customer = customer;
    (req as any).user = decoded; // For general use
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

// ── Restaurant Admin Auth ──────────────────
export const restaurantAuth = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_RESTAURANT_SECRET!) as any;
    const admin = await prisma.restaurantAdmin.findUnique({
      where: { id: decoded.id, isActive: true },
      include: { restaurant: true },
    });
    if (!admin) return res.status(401).json({ error: 'Admin not found' });
    (req as any).admin = admin;
    (req as any).restaurant = admin.restaurant;
    (req as any).restaurantAdmin = decoded; // Matches previous helper field
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

// ── Super Admin Auth ───────────────────────
export const superAdminAuth = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }
  try {
    const decoded = jwt.verify(
      token, process.env.JWT_SUPER_ADMIN_SECRET!
    ) as any;
    const superAdmin = await prisma.superAdmin.findUnique({
      where: { id: decoded.id, isActive: true },
    });
    if (!superAdmin) return res.status(401).json({ error: 'Super admin not found' });
    (req as any).superAdmin = superAdmin;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

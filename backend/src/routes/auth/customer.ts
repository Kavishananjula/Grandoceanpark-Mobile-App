import { Router } from 'express';
import prisma from '../../config/database';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { customerAuth } from '../../middleware/auth';
import { uploadCustomerAvatar } from '../../middleware/upload';

const router = Router();

// Send OTP
router.post('/otp/send', async (req, res) => {
  try {
    const { phone, name } = req.body;

    if (!phone) {
      return res.status(400).json({ error: 'Phone number required' });
    }

    const otp = process.env.NODE_ENV === 'development'
      ? process.env.OTP_DEV_CODE || '123456'
      : Math.floor(100000 + Math.random() * 900000).toString();

    const expiresAt = new Date(
      Date.now() + parseInt(process.env.OTP_EXPIRY_MINS || '10') * 60 * 1000
    );

    const customer = await prisma.customer.upsert({
      where: { phone },
      update: {
        otpCode: otp,
        otpExpiresAt: expiresAt,
        ...(name && { name }),
      },
      create: {
        phone,
        name: name || 'Customer',
        otpCode: otp,
        otpExpiresAt: expiresAt,
      },
    });

    console.log(`📱 OTP for ${phone}: ${otp}`);

    res.json({
      success: true,
      message: 'OTP sent successfully',
      ...(process.env.NODE_ENV === 'development' && { devOtp: otp }),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to send OTP' });
  }
});

// Verify OTP
router.post('/otp/verify', async (req, res) => {
  try {
    const { phone, otp } = req.body;

    if (!phone || !otp) {
      return res.status(400).json({ error: 'Phone and OTP required' });
    }

    const customer = await prisma.customer.findUnique({ where: { phone } });

    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    if (customer.otpCode !== otp) {
      return res.status(400).json({ error: 'Invalid OTP' });
    }

    if (customer.otpExpiresAt && new Date() > customer.otpExpiresAt) {
      return res.status(400).json({ error: 'OTP expired' });
    }

    await prisma.customer.update({
      where: { id: customer.id },
      data: {
        otpCode: null,
        otpExpiresAt: null,
        isVerified: true,
      },
    });

    const token = jwt.sign(
      { id: customer.id, phone: customer.phone, role: 'customer' },
      process.env.JWT_CUSTOMER_SECRET!,
      { expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as any }
    );

    res.json({
      success: true,
      token,
      customer: {
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
        email: customer.email,
        address: customer.address,
        profileImage: customer.profileImage,
        notificationsEnabled: customer.notificationsEnabled,
        privacyPolicyAccepted: customer.privacyPolicyAccepted,
        isVerified: true,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Verification failed' });
  }
});

function customerPublic(c: any) {
  return {
    id: c.id,
    name: c.name,
    phone: c.phone,
    email: c.email,
    address: c.address,
    profileImage: c.profileImage,
    notificationsEnabled: c.notificationsEnabled,
    privacyPolicyAccepted: c.privacyPolicyAccepted,
    isVerified: c.isVerified,
    hasPassword: !!c.passwordHash,
    createdAt: c.createdAt,
  };
}

// Get profile
router.get('/me', customerAuth, async (req, res) => {
  const customer = (req as any).customer;
  if (!customer?.id) {
    return res.status(401).json({ error: 'Login required' });
  }
  res.json({ customer: customerPublic(customer) });
});

// Update profile (name, email, phone, address)
router.put('/profile', customerAuth, async (req, res) => {
  try {
    const customerId = (req as any).customer?.id;
    if (!customerId) {
      return res.status(401).json({ error: 'Login required' });
    }

    const { name, email, phone, address } = req.body;
    const data: Record<string, unknown> = {};

    if (name != null && String(name).trim()) data.name = String(name).trim();
    if (email != null) data.email = String(email).trim() || null;
    if (address != null) data.address = String(address).trim() || null;

    if (phone != null) {
      const normalized = String(phone).replace(/\D/g, '');
      if (normalized.length >= 9) {
        const clash = await prisma.customer.findFirst({
          where: { phone: normalized, NOT: { id: customerId } },
        });
        if (clash) {
          return res.status(409).json({ error: 'Phone number already in use' });
        }
        data.phone = normalized;
      }
    }

    const updated = await prisma.customer.update({
      where: { id: customerId },
      data,
    });

    res.json({ success: true, customer: customerPublic(updated) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Update failed' });
  }
});

// Upload profile photo
router.post(
  '/profile/avatar',
  customerAuth,
  uploadCustomerAvatar.single('image'),
  async (req, res) => {
    try {
      const customerId = (req as any).customer?.id;
      if (!customerId) {
        return res.status(401).json({ error: 'Login required' });
      }
      if (!req.file) {
        return res.status(400).json({ error: 'No image file' });
      }
      const url = `/uploads/customers/${req.file.filename}`;
      const updated = await prisma.customer.update({
        where: { id: customerId },
        data: { profileImage: url },
      });
      res.json({ success: true, url, customer: customerPublic(updated) });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Upload failed' });
    }
  },
);

// Account settings: notifications + privacy policy acceptance
router.put('/settings', customerAuth, async (req, res) => {
  try {
    const customerId = (req as any).customer?.id;
    if (!customerId) {
      return res.status(401).json({ error: 'Login required' });
    }

    const { notificationsEnabled, privacyPolicyAccepted } = req.body;
    const data: Record<string, boolean> = {};

    if (typeof notificationsEnabled === 'boolean') {
      data.notificationsEnabled = notificationsEnabled;
    }
    if (typeof privacyPolicyAccepted === 'boolean') {
      data.privacyPolicyAccepted = privacyPolicyAccepted;
    }

    const updated = await prisma.customer.update({
      where: { id: customerId },
      data,
    });

    res.json({ success: true, customer: customerPublic(updated) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Settings update failed' });
  }
});

// Change / set password (optional — customers can use OTP or password)
router.put('/password', customerAuth, async (req, res) => {
  try {
    const customerId = (req as any).customer?.id;
    if (!customerId) {
      return res.status(401).json({ error: 'Login required' });
    }

    const { currentPassword, newPassword } = req.body;
    if (!newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters' });
    }

    const row = await prisma.customer.findUnique({ where: { id: customerId } });
    if (!row) return res.status(404).json({ error: 'Customer not found' });

    if (row.passwordHash) {
      if (!currentPassword) {
        return res.status(400).json({ error: 'Current password required' });
      }
      const ok = await bcrypt.compare(String(currentPassword), row.passwordHash);
      if (!ok) return res.status(400).json({ error: 'Current password is incorrect' });
    }

    const passwordHash = await bcrypt.hash(String(newPassword), 12);
    await prisma.customer.update({
      where: { id: customerId },
      data: { passwordHash },
    });

    res.json({ success: true, message: 'Password updated' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Password update failed' });
  }
});

export default router;

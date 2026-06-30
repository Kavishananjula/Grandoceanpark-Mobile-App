import { Router } from 'express';
import { Prisma } from '@prisma/client';
import prisma from '../../config/database';
import { AuthRequest } from '../../middleware/auth';
import { uploadOfferImage } from '../../middleware/upload';

const router = Router();

const defaultGradient: Prisma.InputJsonValue = ['#FF9347', '#FF7A3C', '#FF6B2B'];

function toDecimal(n: number): Prisma.Decimal {
  if (!Number.isFinite(n)) return new Prisma.Decimal(0);
  return new Prisma.Decimal(String(n));
}

function parseEndsAt(raw: unknown): Date | null {
  if (raw == null || String(raw).trim() === '') return null;
  const d = new Date(String(raw));
  return Number.isNaN(d.getTime()) ? null : d;
}

function normalizeOrderTypes(raw: unknown): Prisma.InputJsonValue {
  const fallback = ['delivery', 'takeaway', 'dine_in'];
  if (!raw) return fallback;
  if (Array.isArray(raw) && raw.every((x) => typeof x === 'string')) {
    return raw.length ? raw : fallback;
  }
  if (typeof raw === 'string') {
    try {
      const p = JSON.parse(raw);
      if (Array.isArray(p) && p.every((x) => typeof x === 'string')) {
        return p.length ? p : fallback;
      }
    } catch {
      /* ignore */
    }
  }
  return fallback;
}

/**
 * Upload offer hero image (multipart field name: `image`).
 * Returns `{ url: '/uploads/offers/...' }`.
 */
router.post(
  '/upload-image',
  uploadOfferImage.single('image'),
  async (req: AuthRequest, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ success: false, error: 'No image file' });
      }
      const url = `/uploads/offers/${req.file.filename}`;
      res.json({ success: true, url });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  },
);

router.get('/', async (req: AuthRequest, res) => {
  try {
    const restaurantId = req.restaurantAdmin.restaurantId;
    const offers = await prisma.specialOffer.findMany({
      where: { restaurantId },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ offers });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.post('/', async (req: AuthRequest, res) => {
  try {
    const restaurantId = req.restaurantAdmin.restaurantId;
    const {
      title,
      subtitle,
      description,
      badge,
      badgeType,
      promoCode,
      maxUses,
      emoji,
      imageUrl,
      originalPrice,
      offerPrice,
      savingAmount,
      savingPercent,
      validOrderTypes,
      prepTime,
      terms,
      endsAt,
      gradientColors,
      isActive,
    } = req.body;

    const img = imageUrl ? String(imageUrl).trim() : '';
    const titleText = title && String(title).trim() !== '' ? String(title).trim() : 'Today Special';
    if (!img && (!title || String(title).trim() === '')) {
      return res.status(400).json({ success: false, error: 'title required' });
    }

    const orig = originalPrice === undefined || originalPrice === '' ? 0 : Number(originalPrice);
    const off = offerPrice === undefined || offerPrice === '' ? 0 : Number(offerPrice);
    if (!Number.isFinite(orig) || !Number.isFinite(off)) {
      return res.status(400).json({ success: false, error: 'valid original and offer prices required' });
    }

    const saveAmt =
      savingAmount !== undefined && savingAmount !== ''
        ? Number(savingAmount)
        : Math.max(0, orig - off);
    const savePct =
      savingPercent !== undefined && savingPercent !== ''
        ? Number(savingPercent)
        : orig > 0
          ? Math.round(((orig - off) / orig) * 100)
          : 0;

    const gradientJson: Prisma.InputJsonValue = Array.isArray(gradientColors)
      ? (gradientColors as Prisma.InputJsonValue)
      : defaultGradient;

    const data: Prisma.SpecialOfferUncheckedCreateInput = {
      restaurantId,
      title: titleText,
      subtitle: subtitle ? String(subtitle) : null,
      description: description ? String(description) : null,
      badge: badge ? String(badge) : null,
      badgeType: badgeType ? String(badgeType) : 'hot',
      originalPrice: toDecimal(orig),
      offerPrice: toDecimal(off),
      savingAmount: toDecimal(saveAmt),
      savingPercent: toDecimal(savePct),
      emoji: img ? null : emoji ? String(emoji) : null,
      imageUrl: img || null,
      gradientColors: gradientJson,
      promoCode: promoCode ? String(promoCode).trim() : null,
      maxUses: maxUses != null ? parseInt(String(maxUses), 10) : 100,
      validOrderTypes: normalizeOrderTypes(validOrderTypes),
      prepTime: prepTime ? String(prepTime) : null,
      endsAt: parseEndsAt(endsAt),
      isActive: isActive !== false,
      ...(terms !== undefined && terms !== null
        ? { terms: terms as Prisma.InputJsonValue }
        : {}),
    };

    const offer = await prisma.specialOffer.create({ data });

    res.json({ success: true, offer });
  } catch (error: any) {
    const code = error?.code;
    if (code === 'P2002') {
      return res.status(400).json({
        success: false,
        error:
          'That promo code is already used. Leave promo code empty or pick a unique code.',
      });
    }
    const msg = String(error?.message || 'Create failed');
    if (msg.includes('Unknown arg') && msg.includes('imageUrl')) {
      return res.status(500).json({
        success: false,
        error:
          'Server Prisma client is out of date. Stop the API, run: npx prisma generate (and npx prisma migrate deploy), then restart.',
      });
    }
    if (msg.includes('image_url') || (msg.includes('column') && msg.includes('does not exist'))) {
      return res.status(500).json({
        success: false,
        error:
          'Database is missing the image_url column. Run: npx prisma migrate deploy',
      });
    }
    res.status(500).json({ success: false, error: msg });
  }
});

router.put('/:id', async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const restaurantId = req.restaurantAdmin.restaurantId;

    const existing = await prisma.specialOffer.findFirst({
      where: { id, restaurantId },
    });
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Offer not found' });
    }

    const patch = req.body;
    const data: Record<string, unknown> = {};

    const strKeys = [
      'title',
      'subtitle',
      'description',
      'badge',
      'badgeType',
      'promoCode',
      'emoji',
      'imageUrl',
      'prepTime',
    ] as const;
    for (const k of strKeys) {
      if (k in patch) {
        const v = patch[k];
        data[k] = v === '' || v == null ? null : String(v);
      }
    }

    if ('isActive' in patch) data.isActive = !!patch.isActive;

    if ('originalPrice' in patch && patch.originalPrice !== '') {
      data.originalPrice = Number(patch.originalPrice);
    }
    if ('offerPrice' in patch && patch.offerPrice !== '') {
      data.offerPrice = Number(patch.offerPrice);
    }
    if ('savingAmount' in patch && patch.savingAmount !== '') {
      data.savingAmount = Number(patch.savingAmount);
    }
    if ('savingPercent' in patch && patch.savingPercent !== '') {
      data.savingPercent = Number(patch.savingPercent);
    }
    if ('maxUses' in patch) data.maxUses = parseInt(String(patch.maxUses), 10);
    if ('minOrderAmount' in patch) data.minOrderAmount = Number(patch.minOrderAmount);
    if ('validOrderTypes' in patch) data.validOrderTypes = patch.validOrderTypes;
    if ('gradientColors' in patch) data.gradientColors = patch.gradientColors;
    if ('terms' in patch) data.terms = patch.terms;
    if ('endsAt' in patch) {
      data.endsAt = patch.endsAt ? new Date(patch.endsAt) : null;
    }

    const offer = await prisma.specialOffer.update({
      where: { id },
      data: data as any,
    });

    res.json({ success: true, offer });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.delete('/:id', async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const restaurantId = req.restaurantAdmin.restaurantId;

    await prisma.specialOffer.deleteMany({
      where: { id, restaurantId },
    });

    res.json({ success: true, message: 'Offer deleted' });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;

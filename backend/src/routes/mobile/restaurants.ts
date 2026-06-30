import { Router } from 'express';
import prisma from '../../config/database';
import fs from 'fs';
import path from 'path';

const router = Router();

/** Distinct header chips on home (paired with category order) */
const CATEGORY_GRADIENTS: [string, string][] = [
  ['#FF9347', '#FF6B2B'],
  ['#667eea', '#764ba2'],
  ['#11998e', '#38ef7d'],
  ['#f093fb', '#f5576c'],
  ['#4facfe', '#00f2fe'],
  ['#FA709A', '#FEE140'],
  ['#a8edea', '#fed6e3'],
  ['#ffecd2', '#fcb69f'],
  ['#d299c2', '#fef9d7'],
  ['#89f7fe', '#66a6ff'],
];

type TxtAddon = { label: string; price: number; enabled: boolean };
type TxtNode = {
  number: string;
  menuCode: string;
  parts: number[];
  level: number;
  title: string;
  price: number;
  shortDescription: string;
  description: string;
  sizes: Record<string, number>;
  image: string;
  isSpicy: boolean | null;
  isVeg: boolean | null;
  isPopular: boolean | null;
  prepTimeMins: number | null;
  addons: TxtAddon[];
};

type TxtItem = {
  sourceNumber: string;
  menuCode: string;
  name: string;
  price: number;
  shortDescription: string;
  description: string;
  sizes: Record<string, number>;
  image: string;
  isSpicy: boolean;
  isVeg: boolean;
  isPopular: boolean;
  prepTimeMins: number | null;
  addons: TxtAddon[];
};

type TxtSubcategory = {
  sourceNumber: string;
  name: string;
  description?: string;
  items: TxtItem[];
};

type TxtCategory = {
  sourceNumber: string;
  name: string;
  description?: string;
  items: TxtItem[];
  subcategories: TxtSubcategory[];
};

function resolveAssetsDir(): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'assets'),
    path.resolve(process.cwd(), '..', 'assets'),
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function resolveMenuTxtPath(): string | null {
  const assetsDir = resolveAssetsDir();
  if (!assetsDir) return null;
  const p = path.join(assetsDir, 'menu.txt');
  return fs.existsSync(p) ? p : null;
}

function resolveMenusImagesDir(): string | null {
  const assetsDir = resolveAssetsDir();
  if (!assetsDir) return null;
  const p = path.join(assetsDir, 'menusimages');
  return fs.existsSync(p) ? p : null;
}

function slugFromLabel(label: string, fallback = 'menu'): string {
  const s = String(label || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || fallback;
}

function parsePriceValue(raw: string): number | null {
  const s = String(raw || '').trim();
  if (!s) return null;
  const m = s.match(/([0-9][0-9,]*(?:[.][0-9]{1,2})?)/);
  if (!m) return null;
  const n = Number(String(m[1]).replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

function parseBoolValue(raw: string): boolean {
  const s = String(raw || '')
    .trim()
    .toLowerCase();
  if (!s) return true;
  if (['1', 'true', 'yes', 'y', 'on'].includes(s)) return true;
  if (['0', 'false', 'no', 'n', 'off'].includes(s)) return false;
  return true;
}

function parseMenuItemLineText(rawText: string): { title: string; price: number; menuCode: string } {
  let text = String(rawText || '').trim();
  let price = 0;
  const priceMatch = text.match(
    /(?:-|:)?\s*([0-9][0-9,]*(?:[.][0-9]{1,2})?)\s*(rs\.?|lkr)?\s*$/i,
  );
  if (priceMatch) {
    price = Number(String(priceMatch[1]).replace(/,/g, ''));
    text = text
      .slice(0, priceMatch.index)
      .replace(/[-:]\s*$/, '')
      .trim();
  }

  let menuCode = '';
  const codeMatch = text.match(/\(([A-Za-z0-9._-]+)\)\s*$/);
  if (codeMatch) {
    menuCode = String(codeMatch[1] || '').trim();
    text = text.slice(0, codeMatch.index).trim();
  }

  return { title: text, price: Number.isFinite(price) ? price : 0, menuCode };
}

function imagePathForMenuNumber(sourceNumber: string, imagesDir: string | null): string {
  const clean = String(sourceNumber || '').trim();
  if (!clean || !/^\d+(?:\.\d+)*$/.test(clean)) return '';
  const exts = ['.png', '.jpg', '.jpeg', '.webp'];
  if (imagesDir) {
    for (const ext of exts) {
      const filename = `${clean}${ext}`;
      const diskPath = path.join(imagesDir, filename);
      if (fs.existsSync(diskPath)) return `/assets/menusimages/${filename}`;
    }
  }
  return `/assets/menusimages/${clean}.png`;
}

function parseNotepadMenu(source: string): TxtCategory[] {
  const nodes: TxtNode[] = [];
  const nodeRegex = /^(\d+(?:\.\d+)*)\.\s*(.+)$/;

  let current: TxtNode | null = null;
  let addonsMode = false;

  const lines = String(source || '').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = String(rawLine || '').trim();
    if (!line) {
      if (addonsMode) addonsMode = false;
      continue;
    }
    if (line.startsWith('#')) continue;

    if (current && addonsMode) {
      const am = line.match(/^\d+\.\s*(.+)$/);
      const bm = line.match(/^[*-]\s*(.+)$/);
      const addonText = (am?.[1] || bm?.[1] || '').trim();
      if (addonText && /-/.test(addonText)) {
        const parsed = parseMenuItemLineText(addonText);
        if (parsed.title) {
          current.addons.push({
            label: parsed.title,
            price: Number(parsed.price || 0),
            enabled: true,
          });
        }
        continue;
      }
    }

    const m = line.match(nodeRegex);
    if (m) {
      addonsMode = false;
      const number = m[1];
      const parts = number.split('.').map((x) => Number(x));
      const parsed = parseMenuItemLineText(m[2]);
      if (!parsed.title) {
        current = null;
        continue;
      }
      const node: TxtNode = {
        number,
        menuCode: parsed.menuCode || number,
        parts,
        level: parts.length,
        title: parsed.title,
        price: parsed.price,
        shortDescription: '',
        description: '',
        sizes: {},
        image: '',
        isSpicy: null,
        isVeg: null,
        isPopular: null,
        prepTimeMins: null,
        addons: [],
      };
      nodes.push(node);
      current = node;
      continue;
    }

    if (!current) continue;

    if (/^select\s+extra\s+addons$/i.test(line)) {
      addonsMode = true;
      continue;
    }

    addonsMode = false;
    const kv = line.match(/^([a-zA-Z][a-zA-Z\s]*)\s*-\s*(.*)$/);
    if (kv) {
      const key = String(kv[1] || '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, ' ');
      const value = String(kv[2] || '').trim();

      if (key === 'short description' || key === 'shortdescription') {
        current.shortDescription = value;
        continue;
      }
      if (key === 'description') {
        current.description = value;
        continue;
      }
      if (key === 'image') {
        current.image = value;
        continue;
      }
      if (key === 'spicy') {
        current.isSpicy = parseBoolValue(value);
        continue;
      }
      if (key === 'veg') {
        current.isVeg = parseBoolValue(value);
        continue;
      }
      if (key === 'popular') {
        current.isPopular = parseBoolValue(value);
        continue;
      }
      if (key === 'preparation time' || key === 'preparation time mins') {
        const n = parsePriceValue(value);
        if (n != null) current.prepTimeMins = Math.round(n);
        continue;
      }
      if (['half', 'full', 'medium', 'large'].includes(key)) {
        const n = parsePriceValue(value);
        if (n != null) current.sizes[key] = n;
        continue;
      }
    }

    if (!current.description) {
      current.description = line;
    } else {
      current.description = `${current.description} ${line}`.trim();
    }
  }

  const hasChildren = new Set<string>();
  for (const node of nodes) {
    if (node.level <= 1) continue;
    for (let i = 1; i < node.parts.length; i += 1) {
      hasChildren.add(node.parts.slice(0, i).join('.'));
    }
  }

  const categories: TxtCategory[] = [];
  const byNumber = new Map<string, TxtNode>(nodes.map((n) => [n.number, n]));
  const categoryMap = new Map<string, TxtCategory>();
  const subcategoryMap = new Map<string, TxtSubcategory>();

  for (const node of nodes) {
    if (node.level === 1) {
      const cat: TxtCategory = {
        sourceNumber: node.number,
        name: node.title,
        description: node.description || '',
        items: [],
        subcategories: [],
      };
      categories.push(cat);
      categoryMap.set(node.number, cat);
      continue;
    }

    const catKey = String(node.parts[0]);
    const category = categoryMap.get(catKey);
    if (!category) continue;

    if (node.level === 2 && hasChildren.has(node.number)) {
      const sub: TxtSubcategory = {
        sourceNumber: node.number,
        name: node.title,
        description: node.description || '',
        items: [],
      };
      category.subcategories.push(sub);
      subcategoryMap.set(node.number, sub);
      continue;
    }

    const sizes = node.sizes || {};
    const full = sizes.full != null ? Number(sizes.full) : Number(node.price || 0);
    const half = sizes.half != null ? Number(sizes.half) : null;
    const medium = sizes.medium != null ? Number(sizes.medium) : null;
    const large = sizes.large != null ? Number(sizes.large) : null;

    const itemPayload: TxtItem = {
      sourceNumber: node.number,
      menuCode: node.menuCode || node.number,
      name: node.title,
      price: Number.isFinite(full) ? full : 0,
      shortDescription: node.shortDescription || '',
      description: node.description || '',
      sizes: {
        ...(half != null ? { half } : {}),
        ...(Number.isFinite(full) && full > 0 ? { full } : {}),
        ...(medium != null ? { medium } : {}),
        ...(large != null ? { large } : {}),
      },
      image: node.image || '',
      isSpicy: node.isSpicy === true,
      isVeg: node.isVeg === true,
      isPopular: node.isPopular === true,
      prepTimeMins:
        node.prepTimeMins != null && Number.isFinite(Number(node.prepTimeMins))
          ? Math.round(Number(node.prepTimeMins))
          : null,
      addons: Array.isArray(node.addons) ? node.addons : [],
    };

    if (node.level === 2) {
      category.items.push(itemPayload);
      continue;
    }

    const subKey = node.parts.slice(0, 2).join('.');
    let subcategory = subcategoryMap.get(subKey);
    if (!subcategory) {
      const subNode = byNumber.get(subKey);
      subcategory = {
        sourceNumber: subKey,
        name: subNode?.title || `Sub ${subKey}`,
        items: [],
      };
      category.subcategories.push(subcategory);
      subcategoryMap.set(subKey, subcategory);
    }
    subcategory.items.push(itemPayload);
  }

  return categories.filter((cat) => cat.items.length || cat.subcategories.length);
}

function getMenuFromTxtForApi(): any[] | null {
  const menuPath = resolveMenuTxtPath();
  if (!menuPath) return null;
  const source = fs.readFileSync(menuPath, 'utf8');
  const parsed = parseNotepadMenu(source);
  if (!Array.isArray(parsed) || parsed.length === 0) return null;

  const imagesDir = resolveMenusImagesDir();

  const addonsToApi = (list: any[]) =>
    (Array.isArray(list) ? list : [])
      .map((a, idx) => ({
        id: String((a as any)?.id || idx + 1),
        name: String((a as any)?.label || (a as any)?.name || '').trim(),
        price: Number((a as any)?.price || 0),
      }))
      .filter((a) => a.name && Number.isFinite(a.price) && a.price >= 0);

  return parsed.map((cat, cIndex) => {
    const catId = String(cat?.sourceNumber || '').trim() || `cat-${cIndex + 1}`;
    const subcategories = (cat?.subcategories || []).map((sub: any, sIndex: number) => {
      const subId =
        String(sub?.sourceNumber || '').trim() || `${catId}.${sIndex + 1}`;
      return {
        id: subId,
        name: String(sub?.name || '').trim(),
      };
    });

    const directDishes = (cat?.items || []).map((d: any, dIndex: number) => {
      const srcNo = String(d?.sourceNumber || '').trim();
      const sizes = d?.sizes && typeof d.sizes === 'object' ? d.sizes : {};
      const fullPrice =
        sizes.full != null && Number.isFinite(Number(sizes.full))
          ? Number(sizes.full)
          : Number(d?.price || 0);
      const halfPrice =
        sizes.half != null && Number.isFinite(Number(sizes.half))
          ? Number(sizes.half)
          : null;
      const imgRaw = String(d?.image || '').trim();
      const img = imgRaw || imagePathForMenuNumber(srcNo, imagesDir);
      return {
        id: String(srcNo || `txt-${catId}-${dIndex + 1}`),
        menuCode: String(d?.menuCode || srcNo || '').trim(),
        name: String(d?.name || '').trim(),
        shortDescription: String(d?.shortDescription || '').trim(),
        description: String(d?.description || '').trim(),
        price: Number.isFinite(fullPrice) ? fullPrice : 0,
        halfPrice: halfPrice != null ? halfPrice : undefined,
        image: img,
        emoji: '🥘',
        rating: 4.8,
        totalReviews: 0,
        prepTimeMins:
          d?.prepTimeMins != null && Number.isFinite(Number(d.prepTimeMins))
            ? Math.max(1, Math.round(Number(d.prepTimeMins)))
            : 15,
        isPopular: Boolean(d?.isPopular),
        isVeg: Boolean(d?.isVeg),
        isSpicy: Boolean(d?.isSpicy),
        isAvailable: true,
        isHalfAvailable: halfPrice != null && halfPrice > 0,
        subcategoryId: null,
        addons: addonsToApi(d?.addons),
        totalOrders: 0,
        sort: dIndex,
      };
    });

    const subDishes = (cat?.subcategories || []).flatMap((sub: any, sIndex: number) => {
      const subId =
        String(sub?.sourceNumber || '').trim() || `${catId}.${sIndex + 1}`;
      return (sub?.items || []).map((d: any, dIndex: number) => {
        const srcNo = String(d?.sourceNumber || '').trim();
        const sizes = d?.sizes && typeof d.sizes === 'object' ? d.sizes : {};
        const fullPrice =
          sizes.full != null && Number.isFinite(Number(sizes.full))
            ? Number(sizes.full)
            : Number(d?.price || 0);
        const halfPrice =
          sizes.half != null && Number.isFinite(Number(sizes.half))
            ? Number(sizes.half)
            : null;
        const imgRaw = String(d?.image || '').trim();
        const img = imgRaw || imagePathForMenuNumber(srcNo, imagesDir);
        return {
          id: String(srcNo || `txt-${catId}-${subId}-${dIndex + 1}`),
          menuCode: String(d?.menuCode || srcNo || '').trim(),
          name: String(d?.name || '').trim(),
          shortDescription: String(d?.shortDescription || '').trim(),
          description: String(d?.description || '').trim(),
          price: Number.isFinite(fullPrice) ? fullPrice : 0,
          halfPrice: halfPrice != null ? halfPrice : undefined,
          image: img,
          emoji: '🥘',
          rating: 4.8,
          totalReviews: 0,
          prepTimeMins:
            d?.prepTimeMins != null && Number.isFinite(Number(d.prepTimeMins))
              ? Math.max(1, Math.round(Number(d.prepTimeMins)))
              : 15,
          isPopular: Boolean(d?.isPopular),
          isVeg: Boolean(d?.isVeg),
          isSpicy: Boolean(d?.isSpicy),
          isAvailable: true,
          isHalfAvailable: halfPrice != null && halfPrice > 0,
          subcategoryId: subId,
          addons: addonsToApi(d?.addons),
          totalOrders: 0,
          sort: dIndex,
        };
      });
    });

    const dishes = [...directDishes, ...subDishes];

    return {
      id: catId,
      name: String(cat?.name || '').trim(),
      slug: slugFromLabel(String(cat?.name || ''), catId),
      emoji: '🍴',
      image: '',
      subcategories: subcategories.filter((s: any) => s.name),
      dishes,
      updatedAt: new Date().toISOString(),
    };
  });
}

/** Resolve restaurant by slug (mobile app single-restaurant mode) */
router.get('/slug/:slug', async (req, res) => {
  try {
    const { slug } = req.params;
    const restaurant = await prisma.restaurant.findFirst({
      where: { slug, isActive: true },
      select: {
        id: true,
        name: true,
        slug: true,
        logo: true,
        city: true,
        address: true,
        rating: true,
        isOpen: true,
        deliveryFee: true,
      },
    });
    if (!restaurant) {
      return res.status(404).json({ ok: false, error: 'Restaurant not found' });
    }
    res.json({ ok: true, restaurant });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch restaurant' });
  }
});

// Get all restaurants
router.get('/', async (req, res) => {
  try {
    const restaurants = await prisma.restaurant.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        logo: true,
        city: true,
        address: true,
        rating: true,
        isOpen: true,
        deliveryFee: true,
      },
      orderBy: [{ rating: 'desc' }, { name: 'asc' }],
    });
    
    // Fallback data for empty DB
    if (restaurants.length === 0) {
        return res.json({
            ok: true,
            restaurants: [
                { id: '1', name: 'Pizza Hut', emoji: '🍕', category: 'Italian', rating: 4.8 },
                { id: '2', name: 'KFC', emoji: '🍗', category: 'Fast Food', rating: 4.5 },
            ]
        });
    }

    res.json({ ok: true, restaurants });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch restaurants' });
  }
});

function formatOfferTimeLeft(endsAt: Date | null): string {
  if (!endsAt) return 'Open-ended';
  const ms = endsAt.getTime() - Date.now();
  if (ms <= 0) return 'Ended';
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  if (h >= 48) return `${Math.floor(h / 24)}d ${h % 24}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

/** Active special offers for a restaurant (customer app). */
router.get('/:id/special-offers', async (req, res) => {
  try {
    const { id } = req.params;
    const now = new Date();
    const imagesOnly = String(req.query.imagesOnly || '') === '1';
    const rows = await prisma.specialOffer.findMany({
      where: {
        restaurantId: id,
        isActive: true,
        ...(imagesOnly
          ? { AND: [{ imageUrl: { not: null } }, { imageUrl: { not: '' } }] }
          : {}),
        startsAt: { lte: now },
        OR: [{ endsAt: null }, { endsAt: { gt: now } }],
      },
      orderBy: { createdAt: 'desc' },
      ...(imagesOnly ? { take: 3 } : {}),
    });

    const CATEGORY_GRADIENTS: [string, string][] = [
      ['#FF9347', '#FF7A3C'],
      ['#667eea', '#764ba2'],
      ['#11998e', '#38ef7d'],
      ['#f093fb', '#f5576c'],
    ];

    const offers = rows.map((o, i) => {
      const gc = o.gradientColors as string[] | null;
      const pair = CATEGORY_GRADIENTS[i % CATEGORY_GRADIENTS.length];
      const gradient =
        Array.isArray(gc) && gc.length >= 2
          ? [String(gc[0]), String(gc[1]), String(gc[2] ?? gc[1])]
          : [pair[0], pair[1], pair[1]];

      let terms: string[] = [];
      if (Array.isArray(o.terms)) terms = o.terms as string[];
      else if (typeof o.terms === 'string') {
        try {
          const p = JSON.parse(o.terms);
          if (Array.isArray(p)) terms = p;
        } catch {
          terms = [];
        }
      }

      let orderTypes: ('delivery' | 'takeaway' | 'dine_in')[] = [
        'delivery',
        'takeaway',
        'dine_in',
      ];
      try {
        const vt = o.validOrderTypes as unknown;
        if (Array.isArray(vt)) {
          orderTypes = vt.filter((t): t is 'delivery' | 'takeaway' | 'dine_in' =>
            t === 'delivery' || t === 'takeaway' || t === 'dine_in',
          );
        }
      } catch {
        /* keep default */
      }

      return {
        id: o.id,
        title: o.title,
        subtitle: o.subtitle ?? '',
        description: o.description ?? '',
        badge: o.badge ?? '',
        badgeType: (o.badgeType || 'hot') as string,
        originalPrice: Number(o.originalPrice ?? 0),
        offerPrice: Number(o.offerPrice ?? 0),
        savingAmount: Number(o.savingAmount ?? 0),
        savingPercent: Number(o.savingPercent ?? 0),
        emoji: o.emoji ?? '🎁',
        imageUrl: (o as { imageUrl?: string | null }).imageUrl ?? null,
        gradient,
        validUntil: formatOfferTimeLeft(o.endsAt),
        minOrder: Number(o.minOrderAmount ?? 0),
        maxUses: o.maxUses,
        usedCount: o.usedCount,
        promoCode: o.promoCode ?? undefined,
        terms,
        includedItems: [] as unknown[],
        isPopular: false,
        orderTypes,
        prepTime: o.prepTime ?? '20-25 mins',
      };
    });

    res.json({ ok: true, offers });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch special offers' });
  }
});

// Get restaurant details & menu
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const restaurant = await prisma.restaurant.findUnique({
      where: { id },
    });

    if (!restaurant) return res.status(404).json({ error: 'Restaurant not found' });

    // Fetch categories with dish counts
    const categories = await prisma.category.findMany({
      where: { restaurantId: id, isActive: true },
      include: {
        _count: {
          select: { dishes: true }
        }
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });

    // Popular dishes: rank real menu dishes by recent order quantity first,
    // then lifetime totalOrders, then admin popular flag.
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const grouped = await prisma.orderItem.groupBy({
      by: ['dishId'],
      where: {
        dishId: { not: null },
        order: {
          restaurantId: id,
          status: { notIn: ['cancelled', 'rejected'] },
          createdAt: { gte: since },
        },
      },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: 'desc' } },
      take: 16,
    });

    const recentOrderQty = new Map(
      grouped
        .filter((g) => typeof g.dishId === 'string' && g.dishId.length > 0)
        .map((g) => [g.dishId as string, Number(g._sum.quantity ?? 0)]),
    );

    const menuDishes = await prisma.dish.findMany({
      where: {
        restaurantId: id,
        isActive: true,
        isAvailable: true,
        AND: [{ image: { not: null } }, { image: { not: '' } }],
      },
      orderBy: [{ totalOrders: 'desc' }, { sortOrder: 'asc' }, { name: 'asc' }],
    });

    const popularDishes = menuDishes
      .map((dish) => {
        const qty = recentOrderQty.get(dish.id) ?? 0;
        const totalOrders = Number(dish.totalOrders ?? 0);
        const score = qty * 1000 + totalOrders * 10 + (dish.isPopular ? 1 : 0);
        return { dish, qty, score, computed: qty > 0 || totalOrders > 0 };
      })
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (Number(b.dish.rating) !== Number(a.dish.rating)) {
          return Number(b.dish.rating) - Number(a.dish.rating);
        }
        return a.dish.sortOrder - b.dish.sortOrder;
      })
      .slice(0, 12);

    res.json({ 
      ok: true, 
      restaurant: {
        name: restaurant.name,
        logo: restaurant.logo,
      },
      categories: categories.map((c, i) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        image: c.image,
        updatedAt: c.updatedAt.getTime(),
        itemCount: c._count.dishes,
        emoji: c.emoji || '🍴',
        gradient: CATEGORY_GRADIENTS[i % CATEGORY_GRADIENTS.length],
      })),
      popularItems: popularDishes.map((row) => ({
        id: row.dish.id,
        name: row.dish.name,
        description: row.dish.description || '',
        price: Number(row.dish.price),
        image: row.dish.image,
        emoji: row.dish.emoji || '🍲',
        rating: Number(row.dish.rating) || 4.8,
        reviewCount: row.dish.totalReviews ?? 0,
        totalOrders: Math.max(Number(row.dish.totalOrders ?? 0), row.qty ?? 0),
        prepTime: row.dish.prepTimeMins ?? 20,
        isPopular: row.computed ? true : row.dish.isPopular,
        isVeg: row.dish.isVeg,
        isSpicy: row.dish.isSpicy,
      })),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch restaurant home data' });
  }
});

// Get full menu
router.get('/:id/menu', async (req, res) => {
    try {
      const { id } = req.params;
      const txtMenu = getMenuFromTxtForApi();
      if (txtMenu) {
        return res.json({ ok: true, categories: txtMenu });
      }
      const categories = await prisma.category.findMany({
        where: { restaurantId: id, isActive: true },
        include: {
          subcategories: {
            where: { isActive: true },
            orderBy: { sortOrder: 'asc' }
          },
          dishes: {
            where: { isActive: true },
            include: { addons: true },
            orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }]
          }
        },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }]
      });
  
      const mapped = categories.map((c) => ({
        ...c,
        updatedAt: c.updatedAt,
      }));
      res.json({ ok: true, categories: mapped });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Failed to fetch full menu' });
    }
});

export default router;

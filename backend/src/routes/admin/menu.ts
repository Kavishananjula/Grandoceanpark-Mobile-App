import { Router } from "express";
import prisma from "../../config/database";
import { AuthRequest } from "../../middleware/auth";
import { uploadCategoryImage, uploadDishImage } from "../../middleware/upload";
import { suggestCategoryImages } from "../../services/categoryImageSuggest";

const router = Router();

// ── CATEGORIES ───────────────────────────────────────────────────

/**
 * Suggest photo URL(s) from the category name (Google Image Search when configured; else Wikimedia).
 * Query: ?query=Rice&limit=4 — Google Images only when CSE keys set; else Wallpaperflare/Wikimedia.
 */
router.get("/categories/suggest-image", async (req: AuthRequest, res) => {
  try {
    const query = String(req.query.query || "").trim();
    if (query.length < 2) {
      return res
        .status(400)
        .json({ success: false, error: "query required (min 2 characters)" });
    }
    const limitRaw = parseInt(String(req.query.limit || "4"), 10);
    const limit = Number.isFinite(limitRaw)
      ? Math.min(10, Math.max(1, limitRaw))
      : 4;
    const urls = await suggestCategoryImages(query, limit);
    const url = urls[0] ?? null;
    const hasCse = !!(
      String(process.env.GOOGLE_CSE_API_KEY || "").trim() &&
      String(process.env.GOOGLE_CSE_ID || "").trim()
    );
    res.json({
      success: true,
      urls,
      url,
      source: hasCse ? "google_images" : "wallpaperflare_wikimedia",
      hint: hasCse
        ? "Google Images only (Custom Search API). Set CATEGORY_IMAGE_ALLOW_FALLBACK=1 on the server to add Wallpaperflare/Wikimedia when fewer than 4 results."
        : "Add GOOGLE_CSE_API_KEY + GOOGLE_CSE_ID in backend .env for Google Images only. Until then, Wallpaperflare/Wikimedia are used.",
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * Upload a category cover image (multipart field name: `image`).
 * Returns `{ url: '/uploads/categories/...' }` for use in create/update category body.
 */
router.post(
  "/categories/upload-image",
  uploadCategoryImage.single("image"),
  async (req: AuthRequest, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ success: false, error: "No image file" });
      }
      const url = `/uploads/categories/${req.file.filename}`;
      res.json({ success: true, url });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  },
);

/**
 * Get all categories for the logged-in restaurant
 */
router.get("/categories", async (req: AuthRequest, res) => {
  try {
    const restaurantId = req.restaurantAdmin.restaurantId;
    const categories = await prisma.category.findMany({
      where: { restaurantId },
      include: {
        subcategories: {
          where: { isActive: true },
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          include: {
            _count: {
              select: { dishes: true },
            },
          },
        },
        _count: {
          select: { dishes: true },
        },
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
    res.json({ categories });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * Create a new category
 */
router.post("/categories", async (req: AuthRequest, res) => {
  try {
    const { name, description, image, icon, sortOrder } = req.body;
    const restaurantId = req.restaurantAdmin.restaurantId;

    // Auto-generate slug
    const slug = name.toLowerCase().replace(/[^a-z0-9]/g, "-");

    const category = await prisma.category.create({
      data: {
        restaurantId,
        name,
        slug,
        description: description ? String(description) : null,
        image: image ? String(image).trim() || null : null,
        emoji: null,
        icon: icon ? String(icon) : null,
        sortOrder: sortOrder || 0,
      },
    });

    res.json({ success: true, category });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * Get all subcategories for a category
 */
router.get(
  "/categories/:categoryId/subcategories",
  async (req: AuthRequest, res) => {
    try {
      const { categoryId } = req.params;
      const subcategories = await prisma.subcategory.findMany({
        where: { categoryId },
        orderBy: { sortOrder: "asc" },
      });
      res.json({ subcategories });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  },
);

/**
 * Create a subcategory
 */
router.post(
  "/categories/:categoryId/subcategories",
  async (req: AuthRequest, res) => {
    try {
      const { categoryId } = req.params;
      const { name, description, image, sortOrder } = req.body;
      const subcategory = await prisma.subcategory.create({
        data: {
          categoryId,
          name,
          description: description ? String(description) : null,
          image: image ? String(image) : null,
          sortOrder: sortOrder || 0,
        },
      });
      res.json({ success: true, subcategory });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  },
);

/**
 * Update a subcategory
 */
router.put("/subcategories/:id", async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { name, description, image, sortOrder, isActive } = req.body;
    const subcategory = await prisma.subcategory.update({
      where: { id },
      data: {
        name,
        description,
        image,
        sortOrder,
        isActive,
      },
    });
    res.json({ success: true, subcategory });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * Delete a subcategory
 */
router.delete("/subcategories/:id", async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    await prisma.subcategory.delete({
      where: { id },
    });
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ── DISHES ───────────────────────────────────────────────────────

/**
 * Get all dishes for the logged-in restaurant
 */
router.get("/dishes", async (req: AuthRequest, res) => {
  try {
    const restaurantId = req.restaurantAdmin.restaurantId;
    const dishes = await prisma.dish.findMany({
      where: { restaurantId },
      include: { category: true, subcategory: true, addons: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
    res.json({ dishes });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * Create a new dish
 */
router.post(
  "/dishes",
  uploadDishImage.single("image"),
  async (req: AuthRequest, res) => {
    try {
      const {
        categoryId,
        subcategoryId,
        name,
        description,
        price,
        halfPrice,
        isHalfAvailable,
        isVeg,
        isSpicy,
        prepTimeMins,
        emoji,
        isPopular,
      } = req.body;

      // Get image path if uploaded
      const image = req.file ? `/uploads/dishes/${req.file.filename}` : null;

      const restaurantId = req.restaurantAdmin.restaurantId;
      const slug =
        name.toLowerCase().replace(/[^a-z0-9]/g, "-") +
        "-" +
        Date.now().toString().slice(-4);

      const dish = await prisma.dish.create({
        data: {
          restaurantId,
          categoryId,
          subcategoryId: subcategoryId || null,
          name,
          slug,
          description,
          price: parseFloat(price),
          halfPrice: halfPrice ? parseFloat(halfPrice) : 0,
          isHalfAvailable:
            isHalfAvailable === "true" || isHalfAvailable === true,
          isVeg: isVeg === "true" || isVeg === true,
          isSpicy: isSpicy === "true" || isSpicy === true,
          isPopular: isPopular === "true" || isPopular === true,
          prepTimeMins: parseInt(prepTimeMins) || 15,
          emoji,
          image,
        },
      });

      res.json({ success: true, dish });
    } catch (error: any) {
      console.error("Create dish error:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  },
);

/**
 * Update a dish
 */
router.put(
  "/dishes/:id",
  uploadDishImage.single("image"),
  async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const {
        name,
        description,
        categoryId,
        subcategoryId,
        price,
        halfPrice,
        isHalfAvailable,
        isVeg,
        isSpicy,
        prepTimeMins,
        emoji,
        isPopular,
      } = req.body;

      const restaurantId = req.restaurantAdmin.restaurantId;

      const updateData: any = {
        name,
        slug: name ? name.toLowerCase().replace(/[^a-z0-9]/g, "-") : undefined,
        description,
        categoryId,
        subcategoryId: subcategoryId === "" ? null : subcategoryId,
        emoji,
        price: price ? parseFloat(price) : undefined,
        halfPrice: halfPrice ? parseFloat(halfPrice) : undefined,
        prepTimeMins: prepTimeMins ? parseInt(prepTimeMins) : undefined,
        isHalfAvailable: isHalfAvailable === "true" || isHalfAvailable === true,
        isVeg: isVeg === "true" || isVeg === true,
        isSpicy: isSpicy === "true" || isSpicy === true,
        isPopular: isPopular === "true" || isPopular === true,
      };

      if (req.file) {
        updateData.image = `/uploads/dishes/${req.file.filename}`;
      }

      const dish = await prisma.dish.update({
        where: { id, restaurantId },
        data: updateData,
      });

      res.json({ success: true, dish });
    } catch (error: any) {
      console.error("Update dish error:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  },
);

/**
 * Toggle dish availability
 */
router.put("/dishes/:id/toggle", async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { isAvailable } = req.body;
    const restaurantId = req.restaurantAdmin.restaurantId;

    const dish = await prisma.dish.update({
      where: { id, restaurantId },
      data: { isAvailable },
    });

    res.json({ success: true, dish });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * Update a category
 */
router.put("/categories/:id", async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { name, description, image, icon, sortOrder } = req.body;
    const restaurantId = req.restaurantAdmin.restaurantId;

    const slug = String(name || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "-");

    const category = await prisma.category.update({
      where: { id, restaurantId },
      data: {
        name,
        slug,
        description:
          description !== undefined
            ? description
              ? String(description)
              : null
            : undefined,
        image:
          image !== undefined
            ? image
              ? String(image).trim()
              : null
            : undefined,
        emoji: null,
        icon: icon !== undefined ? icon : undefined,
        sortOrder:
          sortOrder !== undefined && sortOrder !== ""
            ? parseInt(String(sortOrder), 10)
            : undefined,
      },
    });

    res.json({ success: true, category });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * Delete a category
 */
router.delete("/categories/:id", async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const restaurantId = req.restaurantAdmin.restaurantId;

    await prisma.category.delete({
      where: { id, restaurantId },
    });

    res.json({ success: true, message: "Category deleted" });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ... existing dishes routes ...

/**
 * Delete a dish
 */
router.delete("/dishes/:id", async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const restaurantId = req.restaurantAdmin.restaurantId;

    await prisma.dish.delete({
      where: { id, restaurantId },
    });

    res.json({ success: true, message: "Dish deleted" });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;

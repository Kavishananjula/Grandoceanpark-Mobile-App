import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";
import QRCode from "qrcode";
import { v4 as uuidv4 } from "uuid";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding Eats database...");

  // 1. Super Admin
  const superAdminHash = await bcrypt.hash("SuperAdmin@123", 12);
  const superAdmin = await prisma.superAdmin.upsert({
    where: { email: "admin@isuruEats.lk" },
    update: {},
    create: {
      name: "Eats Super Admin",
      email: "admin@isuruEats.lk",
      passwordHash: superAdminHash,
      role: "super_admin",
    },
  });
  console.log("✅ Super Admin created:", superAdmin.email);

  // 2. Sample Restaurant
  const restaurant = await prisma.restaurant.upsert({
    where: { slug: "pizza-hut-colombo" },
    update: { rating: 4.6 },
    create: {
      name: "Pizza Hut - Colombo",
      slug: "pizza-hut-colombo",
      description: "Best pizzas in town",
      phone: "0112345678",
      email: "pizzahut@example.com",
      address: "No. 45, Galle Road, Colombo 03",
      city: "Colombo",
      rating: 4.6,
      commissionRate: 10,
      serviceChargePercent: 5,
      deliveryFee: 150,
      createdBy: superAdmin.id,
    },
  });

  // 3. Restaurant Admin
  const adminHash = await bcrypt.hash("Admin@123", 12);
  await prisma.restaurantAdmin.upsert({
    where: { email: "pizzahut.admin@admin.eats.lk" },
    update: {},
    create: {
      restaurantId: restaurant.id,
      name: "Pizza Hut Admin",
      email: "pizzahut.admin@admin.eats.lk",
      passwordHash: adminHash,
      role: "owner",
    },
  });
  console.log("✅ Restaurant Admin created");

  // 4. Categories
  const categories = [
    { name: "Rice", slug: "rice", emoji: "🍚" },
    { name: "Noodles", slug: "noodles", emoji: "🍜" },
    { name: "Pizza", slug: "pizza", emoji: "🍕" },
    { name: "Drinks", slug: "drinks", emoji: "🥤" },
  ];

  for (const cat of categories) {
    await prisma.category.upsert({
      where: {
        restaurantId_slug: { restaurantId: restaurant.id, slug: cat.slug },
      },
      update: {},
      create: { restaurantId: restaurant.id, ...cat },
    });
  }
  console.log("✅ Categories created");

  // 5. Sample Dish
  const riceCategory = await prisma.category.findFirst({
    where: { restaurantId: restaurant.id, slug: "rice" },
  });

  const PH_IMG = {
    rice: "https://images.unsplash.com/photo-1588166524941-3bf61a9c41db?w=800&q=80",
    noodles:
      "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=800&q=80",
    pizza:
      "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800&q=80",
    drink:
      "https://images.unsplash.com/photo-1621263764928-df1144bb669c?w=800&q=80",
  } as const;

  if (riceCategory) {
    await prisma.dish.upsert({
      where: {
        restaurantId_slug: {
          restaurantId: restaurant.id,
          slug: "chicken-fried-rice",
        },
      },
      update: {
        image: PH_IMG.rice,
        description: "Special basmati rice with tender chicken",
      },
      create: {
        restaurantId: restaurant.id,
        categoryId: riceCategory.id,
        name: "Chicken Fried Rice",
        slug: "chicken-fried-rice",
        description: "Special basmati rice with tender chicken",
        emoji: "🍚",
        price: 450,
        image: PH_IMG.rice,
        isPopular: true,
        prepTimeMins: 18,
      },
    });
  }

  const phNoodleCat = await prisma.category.findFirst({
    where: { restaurantId: restaurant.id, slug: "noodles" },
  });
  const phPizzaCat = await prisma.category.findFirst({
    where: { restaurantId: restaurant.id, slug: "pizza" },
  });
  const phDrinkCat = await prisma.category.findFirst({
    where: { restaurantId: restaurant.id, slug: "drinks" },
  });

  if (phNoodleCat) {
    await prisma.dish.upsert({
      where: {
        restaurantId_slug: {
          restaurantId: restaurant.id,
          slug: "ph-spicy-noodles",
        },
      },
      update: { image: PH_IMG.noodles },
      create: {
        restaurantId: restaurant.id,
        categoryId: phNoodleCat.id,
        name: "Spicy Seafood Noodles",
        slug: "ph-spicy-noodles",
        description: "Wok noodles with prawns & vegetables.",
        emoji: "🍜",
        price: 820,
        image: PH_IMG.noodles,
        isPopular: true,
        isSpicy: true,
        prepTimeMins: 16,
      },
    });
  }
  if (phPizzaCat) {
    await prisma.dish.upsert({
      where: {
        restaurantId_slug: {
          restaurantId: restaurant.id,
          slug: "ph-cheese-lovers",
        },
      },
      update: { image: PH_IMG.pizza },
      create: {
        restaurantId: restaurant.id,
        categoryId: phPizzaCat.id,
        name: "Cheese Lovers Pizza",
        slug: "ph-cheese-lovers",
        description: "Double mozzarella & herb crust.",
        emoji: "🍕",
        price: 2200,
        image: PH_IMG.pizza,
        isPopular: true,
        prepTimeMins: 22,
      },
    });
  }
  if (phDrinkCat) {
    await prisma.dish.upsert({
      where: {
        restaurantId_slug: {
          restaurantId: restaurant.id,
          slug: "ph-mango-juice",
        },
      },
      update: { image: PH_IMG.drink },
      create: {
        restaurantId: restaurant.id,
        categoryId: phDrinkCat.id,
        name: "Fresh Mango Juice",
        slug: "ph-mango-juice",
        description: "Chilled — large.",
        emoji: "🥭",
        price: 420,
        image: PH_IMG.drink,
        prepTimeMins: 5,
      },
    });
  }

  // 6. Sample Tables
  for (let i = 1; i <= 5; i++) {
    const qrCode = `${restaurant.id}:${i}:${uuidv4()}`;
    const qrCodeUrl = await QRCode.toDataURL(qrCode);

    await prisma.restaurantTable.upsert({
      where: {
        restaurantId_tableNumber: {
          restaurantId: restaurant.id,
          tableNumber: i,
        },
      },
      update: {},
      create: {
        restaurantId: restaurant.id,
        tableNumber: i,
        qrCode,
        qrCodeUrl,
        capacity: 4,
      },
    });
  }

  // 7. Grand Oceanpark Restaurant — demo menu with stock food photography (Unsplash)
  const IMG = {
    logo: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=400&q=80",
    cover:
      "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=1200&q=80",
    riceCurry:
      "https://images.unsplash.com/photo-1588166524941-3bf61a9c41db?w=800&q=80",
    fishRice:
      "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=800&q=80",
    kottu:
      "https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?w=800&q=80",
    seafoodKottu:
      "https://images.unsplash.com/photo-1563379926898-05f4575a45d8?w=800&q=80",
    pizza:
      "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800&q=80",
    pasta:
      "https://images.unsplash.com/photo-1473093295043-cdd812d0e601?w=800&q=80",
    grill:
      "https://images.unsplash.com/photo-1544025162-d76694265947?w=800&q=80",
    devilled:
      "https://images.unsplash.com/photo-1527474305487-b87b222841cc?w=800&q=80",
    juice:
      "https://images.unsplash.com/photo-1621263764928-df1144bb669c?w=800&q=80",
    dessert:
      "https://images.unsplash.com/photo-1551024506-0bccd828d307?w=800&q=80",
    hoppers:
      "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=800&q=80",
    soup: "https://images.unsplash.com/photo-1547592166-23abf45744cd?w=800&q=80",
    salad:
      "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=800&q=80",
    nuggets:
      "https://images.unsplash.com/photo-1562967914-608f82629705?w=800&q=80",
    icecream:
      "https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=800&q=80",
  } as const;

  const psFamily = await prisma.restaurant.upsert({
    where: { slug: "grand-oceanpark-restaurant" },
    update: {
      logo: IMG.logo,
      coverImage: IMG.cover,
      rating: 4.9,
      description: "The finest dining experience at Grand Oceanpark Cafe.",
    },
    create: {
      id: "dc74eeac-3264-4714-9e2f-4fc4f42de9d5",
      name: "Grand Oceanpark Restaurant",
      slug: "grand-oceanpark-restaurant",
      description: "The finest dining experience at Grand Oceanpark Cafe.",
      logo: IMG.logo,
      coverImage: IMG.cover,
      phone: "0115550100",
      email: "hello@grandoceanpark.lk",
      address: "Grand Oceanpark, Negombo",
      city: "Negombo",
      rating: 4.9,
      commissionRate: 10,
      serviceChargePercent: 5,
      deliveryFee: 120,
      createdBy: superAdmin.id,
    },
  });

  const psAdminHash = await bcrypt.hash("Admin@123", 12);
  await prisma.restaurantAdmin.upsert({
    where: { email: "admin@grandoceanpark.lk" },
    update: {},
    create: {
      restaurantId: psFamily.id,
      name: "Grand Oceanpark Admin",
      email: "admin@grandoceanpark.lk",
      passwordHash: psAdminHash,
      role: "owner",
    },
  });

  /** Super-admin–style login for Grand Oceanpark (case-insensitive email on login) */
  const psNuonHash = await bcrypt.hash("#4QFyKbgG8fT", 12);
  await prisma.restaurantAdmin.upsert({
    where: { email: "grandoceanpark_nuon@isurueats.lk" },
    update: {
      passwordHash: psNuonHash,
      restaurantId: psFamily.id,
      isActive: true,
    },
    create: {
      restaurantId: psFamily.id,
      name: "Grand Oceanpark Restaurant",
      email: "grandoceanpark_nuon@isurueats.lk",
      passwordHash: psNuonHash,
      role: "owner",
    },
  });
  console.log("✅ Grand Oceanpark nuon admin upserted");

  const psCategories = [
    { name: "Breakfast", slug: "breakfast", emoji: "🥞", sortOrder: 0 },
    { name: "Main Meals", slug: "main-meals", emoji: "🍛", sortOrder: 1 },
    { name: "Kottu", slug: "kottu", emoji: "🥘", sortOrder: 2 },
    {
      name: "Appetizers & Snacks",
      slug: "appetizers-snacks",
      emoji: "🍗",
      sortOrder: 3,
    },
    { name: "Drinks", slug: "drinks", emoji: "🥤", sortOrder: 4 },
    { name: "Tea & Coffee", slug: "tea-coffee", emoji: "☕", sortOrder: 5 },
    { name: "Ice Cream", slug: "ice-cream", emoji: "🍨", sortOrder: 6 },
    { name: "Desserts", slug: "desserts", emoji: "🍰", sortOrder: 7 },
  ];

  for (const cat of psCategories) {
    await prisma.category.upsert({
      where: {
        restaurantId_slug: { restaurantId: psFamily.id, slug: cat.slug },
      },
      update: { emoji: cat.emoji, sortOrder: cat.sortOrder },
      create: { restaurantId: psFamily.id, ...cat },
    });
  }

  const catId = async (slug: string) =>
    (await prisma.category.findFirst({
      where: { restaurantId: psFamily.id, slug },
    }))!.id;

  const breakfastId = await catId("breakfast");
  const mainId = await catId("main-meals");
  const kottuId = await catId("kottu");
  const snacksId = await catId("appetizers-snacks");
  const drinkId = await catId("drinks");
  const teaId = await catId("tea-coffee");
  const iceId = await catId("ice-cream");
  const dessertId = await catId("desserts");

  const psDishes: Array<{
    slug: string;
    categoryId: string;
    name: string;
    description: string;
    emoji: string;
    price: number;
    image: string;
    isPopular?: boolean;
    isSpicy?: boolean;
    isVeg?: boolean;
    sortOrder: number;
    prepTimeMins: number;
  }> = [
    {
      slug: "gop-egg-rice",
      categoryId: mainId,
      name: "Egg Fried Rice",
      description: "Fragrant basmati rice with eggs, leeks & carrots.",
      emoji: "🍚",
      price: 850,
      image: IMG.riceCurry,
      isPopular: true,
      sortOrder: 0,
      prepTimeMins: 15,
    },
    {
      slug: "gop-chicken-devilled",
      categoryId: snacksId,
      name: "Chicken Devilled (Portion)",
      description: "Spicy & saucy chicken with onions & peppers.",
      emoji: "🌶️",
      price: 1200,
      image: IMG.devilled,
      isSpicy: true,
      sortOrder: 1,
      prepTimeMins: 20,
    },
    {
      slug: "gop-seafood-kottu",
      categoryId: kottuId,
      name: "Seafood Kottu",
      description: "Chopped roti with calamari, prawns & fish.",
      emoji: "🥘",
      price: 1450,
      image: IMG.seafoodKottu,
      isPopular: true,
      sortOrder: 0,
      prepTimeMins: 18,
    },
    {
      slug: "gop-cheese-kottu",
      categoryId: kottuId,
      name: "Cheese Chicken Kottu",
      description: "Creamy cheese sauce with spicy chicken kottu.",
      emoji: "🧀",
      price: 1350,
      image: IMG.kottu,
      sortOrder: 1,
      prepTimeMins: 18,
    },
    {
      slug: "gop-margherita",
      categoryId: mainId,
      name: "Pizza Margherita",
      description: "Fresh tomato sauce, mozzarella & basil.",
      emoji: "🍕",
      price: 1850,
      image: IMG.pizza,
      isVeg: true,
      sortOrder: 0,
      prepTimeMins: 15,
    },
    {
      slug: "gop-bbq-chicken-pizza",
      categoryId: mainId,
      name: "BBQ Chicken Pizza",
      description: "Smoky BBQ chicken, onions & bell peppers.",
      emoji: "🍗",
      price: 2450,
      image: IMG.pizza,
      isPopular: true,
      sortOrder: 1,
      prepTimeMins: 18,
    },
    {
      slug: "gop-carbonara",
      categoryId: mainId,
      name: "Pasta Carbonara",
      description: "Creamy sauce with egg yolk, cheese & bacon.",
      emoji: "🍝",
      price: 1650,
      image: IMG.pasta,
      sortOrder: 0,
      prepTimeMins: 15,
    },
    {
      slug: "gop-mixed-grill",
      categoryId: mainId,
      name: "GOP Mixed Grill",
      description: "Steak, chicken, sausage & egg with chips.",
      emoji: "🥩",
      price: 3200,
      image: IMG.grill,
      isPopular: true,
      sortOrder: 0,
      prepTimeMins: 25,
    },
    {
      slug: "gop-lime-juice",
      categoryId: drinkId,
      name: "Fresh Lime Juice",
      description: "Chilled lime, mint & light syrup — large.",
      emoji: "🍋",
      price: 380,
      image: IMG.juice,
      isPopular: true,
      sortOrder: 0,
      prepTimeMins: 5,
    },
    {
      slug: "gop-watalappan",
      categoryId: dessertId,
      name: "Watalappan",
      description: "Cardamom-spiced coconut custard — chef’s portion.",
      emoji: "🍮",
      price: 420,
      image: IMG.dessert,
      isPopular: true,
      sortOrder: 1,
      prepTimeMins: 5,
    },
    {
      slug: "gop-string-hoppers",
      categoryId: breakfastId,
      name: "String Hoppers & Curry",
      description: "Soft idiyappam with chicken curry & pol sambol.",
      emoji: "🍽️",
      price: 720,
      image: IMG.hoppers,
      isPopular: true,
      sortOrder: 0,
      prepTimeMins: 20,
    },
    {
      slug: "gop-pol-roti",
      categoryId: breakfastId,
      name: "Pol Roti Platter",
      description: "Coconut roti with lunu miris & dhal.",
      emoji: "🫓",
      price: 580,
      image:
        "https://images.unsplash.com/photo-1606491956689-2ea866880c84?w=800&q=80",
      sortOrder: 1,
      prepTimeMins: 15,
    },
    {
      slug: "gop-tomato-soup",
      categoryId: snacksId,
      name: "Roasted Tomato Soup",
      description: "Cream swirl & herb oil — bowl.",
      emoji: "🍲",
      price: 650,
      image: IMG.soup,
      sortOrder: 0,
      prepTimeMins: 12,
    },
    {
      slug: "gop-garden-salad",
      categoryId: snacksId,
      name: "Garden Salad Bowl",
      description: "Mixed leaves, cherry tomato, citrus dressing.",
      emoji: "🥗",
      price: 890,
      image: IMG.salad,
      isPopular: true,
      isVeg: true,
      sortOrder: 1,
      prepTimeMins: 10,
    },
    {
      slug: "gop-kids-nuggets",
      categoryId: snacksId,
      name: "Kids Chicken Nuggets",
      description: "6 pcs with fries & tomato dip.",
      emoji: "🍗",
      price: 890,
      image: IMG.nuggets,
      sortOrder: 0,
      prepTimeMins: 14,
    },
    {
      slug: "gop-chocolate-icecream",
      categoryId: iceId,
      name: "Chocolate Ice Cream (2 scoops)",
      description: "Belgian chocolate — waffle cone optional.",
      emoji: "🍫",
      price: 480,
      image: IMG.icecream,
      isPopular: true,
      sortOrder: 0,
      prepTimeMins: 4,
    },
    {
      slug: "gop-mango-faluda",
      categoryId: drinkId,
      name: "Mango Faluda",
      description: "Rose syrup, basil seeds, jelly & ice cream.",
      emoji: "🥭",
      price: 720,
      image:
        "https://images.unsplash.com/photo-1579952363873-27f3bade9f55?w=800&q=80",
      isPopular: true,
      sortOrder: 1,
      prepTimeMins: 8,
    },
    {
      slug: "gop-tea",
      categoryId: teaId,
      name: "Ceylon Milk Tea",
      description: "Strong brewed tea with condensed milk.",
      emoji: "☕",
      price: 250,
      image: IMG.juice,
      sortOrder: 0,
      prepTimeMins: 5,
    },
  ];

  for (const d of psDishes) {
    await prisma.dish.upsert({
      where: { restaurantId_slug: { restaurantId: psFamily.id, slug: d.slug } },
      update: {
        name: d.name,
        description: d.description,
        emoji: d.emoji,
        price: d.price,
        image: d.image,
        isPopular: d.isPopular ?? false,
        isSpicy: d.isSpicy ?? false,
        isVeg: d.isVeg ?? false,
        sortOrder: d.sortOrder,
        prepTimeMins: d.prepTimeMins,
      },
      create: {
        restaurantId: psFamily.id,
        categoryId: d.categoryId,
        name: d.name,
        slug: d.slug,
        description: d.description,
        emoji: d.emoji,
        price: d.price,
        image: d.image,
        isPopular: d.isPopular ?? false,
        isSpicy: d.isSpicy ?? false,
        isVeg: d.isVeg ?? false,
        sortOrder: d.sortOrder,
        prepTimeMins: d.prepTimeMins,
      },
    });
  }

  for (let i = 1; i <= 5; i++) {
    const qrCode = `${psFamily.id}:${i}:${uuidv4()}`;
    const qrCodeUrl = await QRCode.toDataURL(qrCode);
    await prisma.restaurantTable.upsert({
      where: {
        restaurantId_tableNumber: { restaurantId: psFamily.id, tableNumber: i },
      },
      update: {},
      create: {
        restaurantId: psFamily.id,
        tableNumber: i,
        qrCode,
        qrCodeUrl,
        capacity: 4,
      },
    });
  }

  // Grand Oceanpark — demo special offers (full-image URLs for mobile hero)
  const psOfferEnds = new Date();
  psOfferEnds.setDate(psOfferEnds.getDate() + 120);

  const psSpecialOffers = [
    {
      promoCode: "GOP-COMBO3",
      title: "3 Person Combo Deal",
      subtitle: "1kg Egg Rice + 1kg Chicken Devilled",
      description:
        "Sharing combo for three — fragrant rice, devilled chicken & sides. Great for families.",
      badge: "Save 17%",
      badgeType: "hot",
      originalPrice: 2300,
      offerPrice: 1900,
      imageUrl: IMG.riceCurry,
      prepTime: "25-30 mins",
      terms: [
        "Valid for dine-in and takeaway",
        "One combo per order",
        "Subject to availability",
      ],
    },
    {
      promoCode: "GOP-FAMILY",
      title: "Family Feast",
      subtitle: "Large pizza + wings + drinks",
      description:
        "Wood-fire pizza, BBQ wings platter, and two large fresh juices — ideal for four.",
      badge: "Save 15%",
      badgeType: "best",
      originalPrice: 4200,
      offerPrice: 3560,
      imageUrl: IMG.pizza,
      prepTime: "30-35 mins",
      terms: ["Delivery & takeaway", "Pre-order recommended on weekends"],
    },
    {
      promoCode: "GOP-LUNCH",
      title: "Weekday Lunch Set",
      subtitle: "Rice, curry & veg — 12–3pm Mon–Fri",
      description:
        "Chef’s rice & curry plate with tempered vegetables and papadam.",
      badge: "Save 29%",
      badgeType: "limited",
      originalPrice: 1200,
      offerPrice: 850,
      imageUrl: IMG.hoppers,
      prepTime: "15-20 mins",
      terms: ["Dine-in & takeaway", "Not valid with other promos"],
    },
  ] as const;

  for (const o of psSpecialOffers) {
    const saving = o.originalPrice - o.offerPrice;
    const pct =
      o.originalPrice > 0 ? Math.round((saving / o.originalPrice) * 100) : 0;
    await prisma.specialOffer.upsert({
      where: { promoCode: o.promoCode },
      update: {
        restaurantId: psFamily.id,
        title: o.title,
        subtitle: o.subtitle,
        description: o.description,
        badge: o.badge,
        badgeType: o.badgeType,
        originalPrice: o.originalPrice,
        offerPrice: o.offerPrice,
        savingAmount: saving,
        savingPercent: pct,
        emoji: null,
        imageUrl: o.imageUrl,
        gradientColors: ["#FF9347", "#FF7A3C", "#FF6B2B"],
        maxUses: 100,
        validOrderTypes: ["delivery", "takeaway", "dine_in"],
        prepTime: o.prepTime,
        terms: o.terms,
        isActive: true,
        endsAt: psOfferEnds,
      },
      create: {
        restaurantId: psFamily.id,
        title: o.title,
        subtitle: o.subtitle,
        description: o.description,
        badge: o.badge,
        badgeType: o.badgeType,
        originalPrice: o.originalPrice,
        offerPrice: o.offerPrice,
        savingAmount: saving,
        savingPercent: pct,
        emoji: null,
        imageUrl: o.imageUrl,
        gradientColors: ["#FF9347", "#FF7A3C", "#FF6B2B"],
        promoCode: o.promoCode,
        maxUses: 100,
        validOrderTypes: ["delivery", "takeaway", "dine_in"],
        prepTime: o.prepTime,
        terms: o.terms,
        isActive: true,
        endsAt: psOfferEnds,
      },
    });
  }

  console.log(
    "✅ Grand Oceanpark Restaurant seeded (demo menu + tables + special offers)",
  );

  console.log("\n🎉 Seeding complete!");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());

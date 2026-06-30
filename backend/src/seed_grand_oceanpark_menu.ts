import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const menu = [
  {
    name: "Breakfast",
    slug: "breakfast",
    emoji: "🥞",
    description: "Freshly prepared Indian breakfast favorites served hot and flavorful.",
    subcategories: [
      { name: "Breads", items: [["Plain Naan", 250], ["Garlic Naan", 300], ["Butter Naan", 350], ["Cheese Naan", 450]] },
      { name: "Parata", items: [["Plain Parata", 100], ["Onion Parata", 200], ["Egg Parata", 250], ["Garlic Parata", 250], ["Cheese Parata", 350]] },
      { name: "Thosei", items: [["Plain Thosai", 250], ["Masala Thosei", 600], ["Egg Thosei", 450]] },
      { name: "Rice (Keeri)", items: [["Plain Rice", 400], ["Ghee Rice", 600]] },
    ],
  },
  {
    name: "Main Meals",
    slug: "main-meals",
    emoji: "🍛",
    description: "Delicious signature meals prepared with rich spices and authentic flavors.",
    subcategories: [
      { name: "Biriyani", items: [["Egg Biriyani", 1400], ["Chicken Biriyani", 2200], ["Prawn Biriyani", 2600], ["Veg Biriyani", 1800], ["Boti Biriyani", 2600]] },
      { name: "Fish", items: [["Fish Ambulthiyal", 2800], ["Grilled Red Mullet / Seer", 3700], ["Fish Florentine", 3700], ["Steamed or Grilled Whole Fish", 4700], ["Thai Lime & Garlic Fish", 3600], ["Sweet & Sour Fish", 2800]] },
      { name: "Calamari", items: [["Sautered Calamari", 3800], ["Chillie Calamari", 3800]] },
      { name: "Prawns", items: [["Meegamu Kalapu Isso Thelata", 2900], ["Garlic Medium Prawns", 3800], ["Garlic Large Prawns", 4800], ["Prawn Crumped", 4200], ["Lagoon Fresh Large Prawns", 5400], ["Lagoon Fresh Prawns", 6500]] },
    ],
  },
  {
    name: "Kottu",
    slug: "kottu",
    emoji: "🥘",
    description: "Creative sweet kottu selections blended with ice cream and toppings.",
    subcategories: [
      { name: "Ice Cream Kottu", items: [["Ice Cream Kottu", 950]] },
      { name: "Select From", items: [["Fruits", 0], ["Cookies", 0], ["Peanut", 0], ["Cardamom", 0], ["Chocolate", 0], ["Cheese", 0]] },
    ],
  },
  {
    name: "Drinks",
    slug: "drinks",
    emoji: "🥤",
    description: "Refreshing beverages, juices, mojitos, and signature coolers.",
    subcategories: [
      { name: "Milk Shakes", items: [["Vanilla", 500], ["Chocolate", 500], ["Strawberry", 550], ["Caramel", 550], ["Banana", 500], ["Mango", 500]] },
      { name: "Lassi", items: [["Plain Lassi", 500], ["Mango Lassi", 550], ["Passion Lassi", 550]] },
      { name: "Faluda", items: [["Plain Faluda", 350], ["Faluda with Ice Cream", 500]] },
      { name: "Mojito", items: [["Lime", 850], ["Carrot & Ginger", 850], ["Manderine", 850], ["Watermelon", 850], ["Black Mojito", 750], ["Mango Mojito", 750], ["Passion Fruit Mojito", 850], ["Blue Wave Mojito", 900]] },
      { name: "Fresh Fruit Juices", items: [["Lime Juice", 500], ["Lime with Soda", 600], ["Passion Fruit", 500], ["Avacado", 500], ["Pinnapple", 500], ["Mango", 500], ["Melon", 500], ["Mixed Fruit", 850], ["Manderin", 850], ["Woodapple", 500], ["Orange", 850], ["Papaya", 400], ["Sunquick", 350], ["Passion & Lime", 600], ["Add Ice Cream", 100]] },
      { name: "Bottled Beverages", items: [["Coca Cola", 300], ["Diet Coke", 300], ["Fanta", 300], ["Sprite", 300], ["Portello", 300], ["Ginger Beer", 300], ["Soda", 300], ["Tonic", 300], ["Bitter Lemon", 300]] },
      { name: "Mineral Water", items: [["Mineral Water (500 ML)", 200], ["Mineral Water (1000 ML)", 300]] },
    ],
  },
  {
    name: "Tea & Coffee",
    slug: "tea-coffee",
    emoji: "☕",
    description: "Premium hot and cold tea & coffee selections for every mood.",
    subcategories: [
      { name: "Hot Coffee", items: [["Espresso", 400], ["Cappuccino", 500], ["Cafe Latte", 500], ["Hot Chocolate", 400], ["Americano", 400], ["Cafe Mocha", 400], ["Mug of Nescafe", 500], ["Mug of Hot Milo", 550]] },
      { name: "Cold Coffee", items: [["Iced Milo", 600], ["Iced Coffee", 400], ["Iced Coffee with Ice Cream", 500]] },
      { name: "Tea", items: [["Black Tea", 200], ["Milk Tea", 400], ["Cardamom Tea", 400], ["Green Tea", 350], ["Cinnamon Tea", 350], ["Lemon Tea", 350], ["Ginger Tea", 350], ["Mint Tea", 350], ["Strawberry Tea", 350], ["Herbal Tea", 350], ["Ice Tea", 500], ["Chai Masala Tea", 400]] },
    ],
  },
  {
    name: "Ice Cream",
    slug: "ice-cream",
    emoji: "🍨",
    description: "Creamy frozen delights with classic and premium flavors.",
    subcategories: [
      { name: "Classic Ice Creams", items: [["Vanilla", 400], ["Chocolate", 400], ["Fruit & Nut", 500], ["Cookie & Cream", 700], ["Mango Fusion", 550], ["Strawberry Sundae", 600]] },
      { name: "Signature Specials", items: [["Little Rainbow", 500], ["Double Delight", 550], ["Golden Rush", 500], ["The Frozen Affairs", 600], ["Choco Blish", 550], ["Kiddo Special", 700], ["Mega Earthquake", 1350], ["The Rock", 900], ["Nutty Delight", 700], ["Berry Bomb", 600], ["Faluda Fantasy", 650], ["Unicorn Fairystyle", 1850], ["Banana Split", 750], ["Grand Special Coffee Delight", 900]] },
    ],
  },
  {
    name: "Desserts",
    slug: "desserts",
    emoji: "🍰",
    description: "Sweet traditional and modern desserts to complete your meal.",
    subcategories: [
      { name: "Traditional Desserts", items: [["Watalappan", 400], ["Cream Caramel", 400], ["Sago Delight", 400]] },
      { name: "Fruit Desserts", items: [["Fruit Salad", 400], ["Fruit Salad + Ice Cream", 500], ["Fresh Fruit Plate", 550], ["Fried Banana with Ice Cream", 650]] },
    ],
  },
  {
    name: "Seafood Specials",
    slug: "seafood-specials",
    emoji: "🦐",
    description: "Fresh seafood dishes prepared with authentic coastal flavors.",
    subcategories: [
      { name: "Fish Specials", items: [["Fish Ambulthiyal", 2800], ["Thai Lime & Garlic Fish", 3600], ["Sweet & Sour Fish", 2800]] },
      { name: "Calamari Specials", items: [["Sautered Calamari", 3800], ["Chillie Calamari", 3800]] },
      { name: "Prawn Specials", items: [["Garlic Medium Prawns", 3800], ["Garlic Large Prawns", 4800], ["Lagoon Fresh Prawns", 6500]] },
    ],
  },
] as const;

async function main() {
  const restaurant = await prisma.restaurant.findUnique({
    where: { slug: "grand-oceanpark-restaurant" },
  });
  if (!restaurant) {
    throw new Error("Grand Oceanpark Restaurant not found. Run backend seed first.");
  }

  const wantedCategorySlugs = new Set(menu.map((category) => category.slug));
  const wantedDishSlugs = new Set<string>();
  const touchedSubcategoryIds = new Set<string>();

  await prisma.category.updateMany({
    where: { restaurantId: restaurant.id, slug: { notIn: [...wantedCategorySlugs] } },
    data: { isActive: false },
  });

  for (const [categoryIndex, categoryData] of menu.entries()) {
    const category = await prisma.category.upsert({
      where: { restaurantId_slug: { restaurantId: restaurant.id, slug: categoryData.slug } },
      update: {
        name: categoryData.name,
        description: categoryData.description,
        emoji: categoryData.emoji,
        sortOrder: categoryIndex,
        isActive: true,
      },
      create: {
        restaurantId: restaurant.id,
        name: categoryData.name,
        slug: categoryData.slug,
        description: categoryData.description,
        emoji: categoryData.emoji,
        sortOrder: categoryIndex,
      },
    });

    const wantedSubNames = new Set(categoryData.subcategories.map((subcategory) => subcategory.name));
    await prisma.subcategory.updateMany({
      where: { categoryId: category.id, name: { notIn: [...wantedSubNames] } },
      data: { isActive: false },
    });

    for (const [subcategoryIndex, subcategoryData] of categoryData.subcategories.entries()) {
      const existingSubcategory = await prisma.subcategory.findFirst({
        where: { categoryId: category.id, name: subcategoryData.name },
      });
      const subcategory = existingSubcategory
        ? await prisma.subcategory.update({
            where: { id: existingSubcategory.id },
            data: { sortOrder: subcategoryIndex, isActive: true },
          })
        : await prisma.subcategory.create({
            data: {
              categoryId: category.id,
              name: subcategoryData.name,
              sortOrder: subcategoryIndex,
            },
          });
      touchedSubcategoryIds.add(subcategory.id);

      for (const [itemIndex, item] of subcategoryData.items.entries()) {
        const [name, price] = item;
        const dishSlug = `${categoryData.slug}-${slugify(subcategoryData.name)}-${slugify(name)}`;
        wantedDishSlugs.add(dishSlug);
        await prisma.dish.upsert({
          where: { restaurantId_slug: { restaurantId: restaurant.id, slug: dishSlug } },
          update: {
            categoryId: category.id,
            subcategoryId: subcategory.id,
            name,
            description: subcategoryData.name,
            price,
            sortOrder: itemIndex,
            isActive: true,
            isAvailable: true,
            emoji: categoryData.emoji,
          },
          create: {
            restaurantId: restaurant.id,
            categoryId: category.id,
            subcategoryId: subcategory.id,
            name,
            slug: dishSlug,
            description: subcategoryData.name,
            price,
            emoji: categoryData.emoji,
            sortOrder: itemIndex,
            prepTimeMins: 15,
          },
        });
      }
    }
  }

  await prisma.dish.updateMany({
    where: { restaurantId: restaurant.id, slug: { notIn: [...wantedDishSlugs] } },
    data: { isActive: false, isAvailable: false },
  });

  await prisma.subcategory.updateMany({
    where: { category: { restaurantId: restaurant.id }, id: { notIn: [...touchedSubcategoryIds] } },
    data: { isActive: false },
  });

  console.log("Grand Oceanpark menu updated: 8 categories, ordered subcategories, fresh item list.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const db = new sqlite3.Database(path.join(__dirname, 'db.sqlite'));

const images = {
  breakfast: "https://images.unsplash.com/photo-1533089860892-a7c6f0a88666",
  riceCurry: "https://images.unsplash.com/photo-1601050638917-3af06dc2072e",
  friedRice: "https://images.unsplash.com/photo-1603133872878-684f208fb84b",
  noodles: "https://images.unsplash.com/photo-1585032226651-759b368d7246",
  kottu: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd",
  shortEats: "https://images.unsplash.com/photo-1626074353765-517a681e40be",
  drinks: "https://images.unsplash.com/photo-1513558161293-cdaf76589bbe",
  tea: "https://images.unsplash.com/photo-1576092768241-dec231879fc3",
  coffee: "https://images.unsplash.com/photo-1511920170033-f8396924c348",
  iceCream: "https://images.unsplash.com/photo-1570197781417-0a5f0e30349c",
  desserts: "https://images.unsplash.com/photo-1563729784474-d77dbb933a9e",
};

const menuData = [
  {
    category: "Breakfast",
    image: images.breakfast,
    use_subcategories: 0,
    items: [
      { title: "Parata (2 Nos) + Egg Parata (1 Nos)", price: 500, img: images.breakfast },
      { title: "Kiribath (2 Pcs) + Pol Roti (2 Pcs)", price: 500, img: images.breakfast },
      { title: "Pol Roti (2 Pcs)", price: 500, img: images.breakfast },
      { title: "Egg Hoppers (1) + Plain Hoppers (3)", price: 500, img: images.breakfast },
      { title: "Spaghetti", price: 1300, img: images.noodles }
    ]
  },
  {
    category: "Main Meals",
    image: images.riceCurry,
    use_subcategories: 1,
    subcategories: [
      {
        label: "Rice & Curry",
        items: [
          { title: "Vegetable Rice & Curry (Plated)", price: 500, img: images.riceCurry },
          { title: "Chicken Rice & Curry (Plated)", price: 600, img: images.riceCurry },
          { title: "Fish Rice & Curry (Plated)", price: 600, img: images.riceCurry },
          { title: "Pork Rice & Curry (Plated)", price: 750, img: images.riceCurry },
          { title: "Special Chicken Rice & Curry", price: 750, img: images.riceCurry },
          { title: "Special Fish Rice & Curry", price: 750, img: images.riceCurry },
          { title: "Special Pork Rice & Curry", price: 850, img: images.riceCurry }
        ]
      },
      {
        label: "Fried Rice",
        items: [
          { title: "Vegetable & Egg Fried Rice (Small)", price: 700, img: images.friedRice },
          { title: "Chicken Fried Rice (Small)", price: 900, img: images.friedRice },
          { title: "Sea Food Fried Rice (Small)", price: 1000, img: images.friedRice },
          { title: "Mixed Fried Rice (Small)", price: 1250, img: images.friedRice },
          { title: "Special Grand Fried Rice (Small)", price: 1500, img: images.friedRice },
          { title: "Chicken Biriyani (Small)", price: 1200, img: images.friedRice },
          { title: "Vegetable & Egg Fried Rice (Medium)", price: 1200, img: images.friedRice },
          { title: "Chicken Fried Rice (Medium)", price: 1600, img: images.friedRice },
          { title: "Sea Food Fried Rice (Medium)", price: 1800, img: images.friedRice },
          { title: "Mixed Fried Rice (Medium)", price: 2300, img: images.friedRice },
          { title: "Special Grand Fried Rice (Medium)", price: 2800, img: images.friedRice },
          { title: "Chicken Biriyani (Medium)", price: 2200, img: images.friedRice },
          { title: "Vegetable & Egg Fried Rice (Large)", price: 1800, img: images.friedRice },
          { title: "Chicken Fried Rice (Large)", price: 2400, img: images.friedRice },
          { title: "Sea Food Fried Rice (Large)", price: 2700, img: images.friedRice },
          { title: "Mixed Fried Rice (Large)", price: 3450, img: images.friedRice },
          { title: "Special Grand Fried Rice (Large)", price: 4200, img: images.friedRice },
          { title: "Chicken Biriyani (Large)", price: 3300, img: images.friedRice }
        ]
      },
      {
        label: "Fried Noodles",
        items: [
          { title: "Vegetable & Egg Fried Noodles (Small)", price: 700, img: images.noodles },
          { title: "Chicken Fried Noodles (Small)", price: 900, img: images.noodles },
          { title: "Sea Food Fried Noodles (Small)", price: 1000, img: images.noodles },
          { title: "Mixed Fried Noodles (Small)", price: 1250, img: images.noodles },
          { title: "Special Grand Fried Noodles (Small)", price: 1500, img: images.noodles },
          { title: "Vegetable & Egg Fried Noodles (Medium)", price: 1200, img: images.noodles },
          { title: "Chicken Fried Noodles (Medium)", price: 1600, img: images.noodles },
          { title: "Sea Food Fried Noodles (Medium)", price: 1800, img: images.noodles },
          { title: "Mixed Fried Noodles (Medium)", price: 2300, img: images.noodles },
          { title: "Special Grand Fried Noodles (Medium)", price: 2800, img: images.noodles },
          { title: "Vegetable & Egg Fried Noodles (Large)", price: 1800, img: images.noodles },
          { title: "Chicken Fried Noodles (Large)", price: 2400, img: images.noodles },
          { title: "Sea Food Fried Noodles (Large)", price: 2700, img: images.noodles },
          { title: "Mixed Fried Noodles (Large)", price: 3450, img: images.noodles },
          { title: "Special Grand Fried Noodles (Large)", price: 4200, img: images.noodles }
        ]
      }
    ]
  },
  {
    category: "Kottu",
    image: images.kottu,
    use_subcategories: 1,
    subcategories: [
      {
        label: "Small",
        items: [
          { title: "Vegetable & Egg Kottu", price: 700, img: images.kottu },
          { title: "Chicken Kottu", price: 900, img: images.kottu },
          { title: "Sea Food Kottu", price: 1000, img: images.kottu },
          { title: "Cheese Kottu", price: 1200, img: images.kottu },
          { title: "Beef Kottu", price: 1200, img: images.kottu },
          { title: "Mixed Kottu", price: 1250, img: images.kottu },
          { title: "Special Grand Kottu", price: 1500, img: images.kottu }
        ]
      },
      {
        label: "Medium",
        items: [
          { title: "Vegetable & Egg Kottu", price: 1200, img: images.kottu },
          { title: "Chicken Kottu", price: 1600, img: images.kottu },
          { title: "Sea Food Kottu", price: 1800, img: images.kottu },
          { title: "Cheese Kottu", price: 2200, img: images.kottu },
          { title: "Beef Kottu", price: 2200, img: images.kottu },
          { title: "Mixed Kottu", price: 2300, img: images.kottu },
          { title: "Special Grand Kottu", price: 2800, img: images.kottu }
        ]
      },
      {
        label: "Large",
        items: [
          { title: "Vegetable & Egg Kottu", price: 1800, img: images.kottu },
          { title: "Chicken Kottu", price: 2400, img: images.kottu },
          { title: "Sea Food Kottu", price: 2700, img: images.kottu },
          { title: "Cheese Kottu", price: 3300, img: images.kottu },
          { title: "Beef Kottu", price: 3300, img: images.kottu },
          { title: "Mixed Kottu", price: 3450, img: images.kottu },
          { title: "Special Grand Kottu", price: 4200, img: images.kottu }
        ]
      }
    ]
  },
  {
    category: "Appetizers & Snacks",
    image: images.shortEats,
    use_subcategories: 1,
    subcategories: [
      {
        label: "Short Eats",
        items: [
          { title: "Vegetable Rotti", price: 120, img: images.shortEats },
          { title: "Egg Rotti", price: 120, img: images.shortEats },
          { title: "Fish Rotti", price: 120, img: images.shortEats },
          { title: "Chicken Rotti", price: 120, img: images.shortEats },
          { title: "Vegetable Roll", price: 120, img: images.shortEats },
          { title: "Egg Roll", price: 120, img: images.shortEats },
          { title: "Fish Roll", price: 120, img: images.shortEats },
          { title: "Chicken Roll", price: 120, img: images.shortEats },
          { title: "Hot Dog", price: 350, img: images.shortEats },
          { title: "Chicken Bun", price: 140, img: images.shortEats },
          { title: "Egg Bun", price: 140, img: images.shortEats },
          { title: "Fish Bun", price: 140, img: images.shortEats },
          { title: "French Fries", price: 700, img: images.shortEats }
        ]
      },
      {
        label: "Omelette",
        items: [
          { title: "Savoury Omelette", price: 550, img: images.shortEats },
          { title: "Cheese Omelette", price: 850, img: images.shortEats }
        ]
      },
      {
        label: "Extras",
        items: [
          { title: "Cashew Curry", price: 1200, img: images.shortEats },
          { title: "Fried Fish", price: 900, img: images.shortEats },
          { title: "Chicken Devilled", price: 900, img: images.shortEats },
          { title: "Fish Devilled", price: 900, img: images.shortEats },
          { title: "Prawns Devilled", price: 1200, img: images.shortEats },
          { title: "Pork Devilled", price: 550, img: images.shortEats },
          { title: "Cuttlefish Devilled", price: 850, img: images.shortEats }
        ]
      }
    ]
  },
  {
    category: "Drinks",
    image: images.drinks,
    use_subcategories: 1,
    subcategories: [
      {
        label: "Milkshakes",
        items: [
          { title: "Vanilla Milkshake", price: 450, img: images.drinks },
          { title: "Chocolate Milkshake", price: 450, img: images.drinks },
          { title: "Strawberry Milkshake", price: 500, img: images.drinks },
          { title: "Caramel Milkshake", price: 500, img: images.drinks },
          { title: "Banana Milkshake", price: 450, img: images.drinks },
          { title: "Mango Milkshake", price: 450, img: images.drinks }
        ]
      },
      {
        label: "Lassi",
        items: [
          { title: "Plain Lassi", price: 450, img: images.drinks },
          { title: "Mango Lassi", price: 500, img: images.drinks },
          { title: "Passion Lassi", price: 500, img: images.drinks }
        ]
      },
      {
        label: "Faluda",
        items: [
          { title: "Plain Faluda", price: 300, img: images.drinks },
          { title: "Faluda + Ice Cream", price: 450, img: images.drinks }
        ]
      },
      {
        label: "Fruit Juices",
        items: [
          { title: "Lime Juice", price: 550, img: images.drinks },
          { title: "Lime Soda", price: 550, img: images.drinks },
          { title: "Passion Fruit Juice", price: 450, img: images.drinks },
          { title: "Avocado Juice", price: 550, img: images.drinks },
          { title: "Pineapple Juice", price: 550, img: images.drinks },
          { title: "Mango Juice", price: 800, img: images.drinks },
          { title: "Melon Juice", price: 450, img: images.drinks },
          { title: "Mixed Fruit Juice", price: 550, img: images.drinks },
          { title: "Mandarin Juice", price: 800, img: images.drinks },
          { title: "Wood Apple Juice", price: 450, img: images.drinks },
          { title: "Orange Juice", price: 800, img: images.drinks },
          { title: "Papaya Juice", price: 400, img: images.drinks },
          { title: "Sunquick", price: 300, img: images.drinks },
          { title: "Passion & Lime Juice", price: 650, img: images.drinks }
        ]
      },
      {
        label: "Mojito",
        items: [
          { title: "Lime Mojito", price: 850, img: images.drinks },
          { title: "Carrot & Ginger Mojito", price: 850, img: images.drinks },
          { title: "Mandarin Mojito", price: 850, img: images.drinks },
          { title: "Watermelon Mojito", price: 850, img: images.drinks },
          { title: "Black Mojito", price: 750, img: images.drinks },
          { title: "Mango Mojito", price: 750, img: images.drinks },
          { title: "Passion Fruit Mojito", price: 850, img: images.drinks },
          { title: "Blue Wave Mojito", price: 900, img: images.drinks }
        ]
      },
      {
        label: "Yoghurt Drinks",
        items: [
          { title: "Vanilla Yoghurt Drink", price: 200, img: images.drinks },
          { title: "Strawberry Yoghurt Drink", price: 200, img: images.drinks },
          { title: "Blue Berry Yoghurt Drink", price: 200, img: images.drinks },
          { title: "Mango Yoghurt Drink", price: 200, img: images.drinks }
        ]
      },
      {
        label: "Energy Drinks",
        items: [
          { title: "Spinner", price: 400, img: images.drinks },
          { title: "Ride", price: 400, img: images.drinks },
          { title: "100 Plus", price: 700, img: images.drinks },
          { title: "Red Bull", price: 750, img: images.drinks },
          { title: "Monster", price: 750, img: images.drinks }
        ]
      },
      {
        label: "Canned Drinks",
        items: [
          { title: "Suncrush Red Apple", price: 200, img: images.drinks },
          { title: "Suncrush Green Apple", price: 200, img: images.drinks },
          { title: "Suncrush Grapes", price: 200, img: images.drinks },
          { title: "Suncrush Ginger Beer", price: 200, img: images.drinks },
          { title: "Coca Cola Can", price: 350, img: images.drinks },
          { title: "Sprite Can", price: 350, img: images.drinks }
        ]
      },
      {
        label: "Bottled Drinks",
        items: [
          { title: "Mineral Water (Small)", price: 100, img: images.drinks },
          { title: "Soda (Small)", price: 230, img: images.drinks },
          { title: "Coca Cola (Small)", price: 230, img: images.drinks },
          { title: "Sprite (Small)", price: 230, img: images.drinks },
          { title: "Ginger Beer (Small)", price: 230, img: images.drinks },
          { title: "Orange Crush (Small)", price: 280, img: images.drinks },
          { title: "Cream Soda (Small)", price: 280, img: images.drinks },
          { title: "Fanta (Small)", price: 280, img: images.drinks },
          { title: "Mineral Water (1L)", price: 200, img: images.drinks },
          { title: "Soda (1L)", price: 380, img: images.drinks },
          { title: "Coca Cola (1L)", price: 380, img: images.drinks },
          { title: "Sprite (1L)", price: 380, img: images.drinks },
          { title: "Ginger Beer (1L)", price: 380, img: images.drinks },
          { title: "Orange Crush (1L)", price: 380, img: images.drinks },
          { title: "Cream Soda (1L)", price: 380, img: images.drinks },
          { title: "Fanta (1L)", price: 380, img: images.drinks },
          { title: "Mineral Water (1.5L)", price: 250, img: images.drinks },
          { title: "Soda (1.5L)", price: 480, img: images.drinks },
          { title: "Coca Cola (1.5L)", price: 480, img: images.drinks },
          { title: "Sprite (1.5L)", price: 480, img: images.drinks },
          { title: "Ginger Beer (1.5L)", price: 480, img: images.drinks },
          { title: "Orange Crush (1.5L)", price: 480, img: images.drinks },
          { title: "Cream Soda (1.5L)", price: 480, img: images.drinks },
          { title: "Fanta (1.5L)", price: 480, img: images.drinks }
        ]
      }
    ]
  },
  {
    category: "Tea & Coffee",
    image: images.coffee,
    use_subcategories: 1,
    subcategories: [
      {
        label: "Tea",
        items: [
          { title: "Black Tea", price: 200, img: images.tea },
          { title: "Milk Tea", price: 400, img: images.tea },
          { title: "Cardamom Tea", price: 400, img: images.tea },
          { title: "Green Tea", price: 350, img: images.tea },
          { title: "Cinnamon Tea", price: 350, img: images.tea },
          { title: "Lemon Tea", price: 350, img: images.tea },
          { title: "Ginger Tea", price: 350, img: images.tea },
          { title: "Mint Tea", price: 350, img: images.tea },
          { title: "Strawberry Tea", price: 350, img: images.tea },
          { title: "Herbal Tea", price: 350, img: images.tea },
          { title: "Ice Tea", price: 500, img: images.tea },
          { title: "Chai Masala Tea", price: 400, img: images.tea }
        ]
      },
      {
        label: "Coffee",
        items: [
          { title: "Espresso", price: 400, img: images.coffee },
          { title: "Cappuccino", price: 500, img: images.coffee },
          { title: "Cafe Latte", price: 500, img: images.coffee },
          { title: "Hot Chocolate", price: 400, img: images.coffee },
          { title: "Americano", price: 400, img: images.coffee },
          { title: "Cafe Mocha", price: 400, img: images.coffee },
          { title: "Mug Of Nescafe", price: 500, img: images.coffee },
          { title: "Mug Of Hot Milo", price: 550, img: images.coffee },
          { title: "Iced Milo", price: 600, img: images.coffee },
          { title: "Iced Coffee", price: 400, img: images.coffee },
          { title: "Iced Coffee With Ice Cream", price: 500, img: images.coffee }
        ]
      }
    ]
  },
  {
    category: "Ice Cream",
    image: images.iceCream,
    use_subcategories: 1,
    subcategories: [
      {
        label: "Classic",
        items: [
          { title: "Vanilla", price: 400, img: images.iceCream },
          { title: "Chocolate", price: 400, img: images.iceCream },
          { title: "Fruit & Nut", price: 500, img: images.iceCream }
        ]
      },
      {
        label: "Sundaes",
        items: [
          { title: "Little Rainbow", price: 500, img: images.iceCream },
          { title: "Double Delight", price: 550, img: images.iceCream },
          { title: "Cookie & Cream", price: 700, img: images.iceCream },
          { title: "Golden Rush", price: 500, img: images.iceCream },
          { title: "The Frozen Affairs", price: 600, img: images.iceCream },
          { title: "Choco Blish", price: 550, img: images.iceCream },
          { title: "Kiddo Special", price: 700, img: images.iceCream },
          { title: "Mango Fusion", price: 550, img: images.iceCream },
          { title: "Strawberry Sundae", price: 600, img: images.iceCream },
          { title: "Mega Earthquake", price: 1350, img: images.iceCream },
          { title: "The Rock", price: 900, img: images.iceCream },
          { title: "Nutty Delight", price: 700, img: images.iceCream },
          { title: "Berry Bomb", price: 600, img: images.iceCream },
          { title: "Faluda Fantasy", price: 650, img: images.iceCream },
          { title: "Unicorn Fairystyle", price: 1850, img: images.iceCream },
          { title: "Banana Split", price: 750, img: images.iceCream },
          { title: "Grand Special Coffee Delight", price: 900, img: images.iceCream }
        ]
      },
      {
        label: "Single Scoop",
        items: [
          { title: "Cone - Vanilla", price: 150, img: images.iceCream },
          { title: "Cone - Chocolate", price: 150, img: images.iceCream },
          { title: "Cone - Strawberry", price: 180, img: images.iceCream },
          { title: "Cone - Fruit & Nut", price: 180, img: images.iceCream },
          { title: "Cone - Mango", price: 180, img: images.iceCream },
          { title: "Cone - Twist", price: 350, img: images.iceCream },
          { title: "Cone - Hakuru Mix", price: 350, img: images.iceCream },
          { title: "Cone - Cookie & Cream", price: 350, img: images.iceCream },
          { title: "Cone - Verry Berry", price: 350, img: images.iceCream },
          { title: "Cone - Choco Chip", price: 350, img: images.iceCream },
          { title: "Cone - Rockey Road", price: 350, img: images.iceCream },
          { title: "Cone - Hazelnut", price: 350, img: images.iceCream },
          { title: "Cone - Raspberry", price: 350, img: images.iceCream },
          { title: "Dish - Vanilla", price: 250, img: images.iceCream },
          { title: "Dish - Chocolate", price: 250, img: images.iceCream },
          { title: "Dish - Strawberry", price: 280, img: images.iceCream },
          { title: "Dish - Fruit & Nut", price: 280, img: images.iceCream },
          { title: "Dish - Mango", price: 280, img: images.iceCream },
          { title: "Dish - Twist", price: 450, img: images.iceCream },
          { title: "Dish - Hakuru Mix", price: 450, img: images.iceCream },
          { title: "Dish - Cookie & Cream", price: 450, img: images.iceCream },
          { title: "Dish - Verry Berry", price: 450, img: images.iceCream },
          { title: "Dish - Choco Chip", price: 450, img: images.iceCream },
          { title: "Dish - Rockey Road", price: 450, img: images.iceCream },
          { title: "Dish - Hazelnut", price: 450, img: images.iceCream },
          { title: "Dish - Raspberry", price: 450, img: images.iceCream }
        ]
      },
      {
        label: "Ice Cream Kottu",
        items: [
          { title: "Fruits Ice Cream Kottu", price: 950, img: images.iceCream },
          { title: "Cookies Ice Cream Kottu", price: 950, img: images.iceCream },
          { title: "Peanut Ice Cream Kottu", price: 950, img: images.iceCream },
          { title: "Cardamom Ice Cream Kottu", price: 950, img: images.iceCream },
          { title: "Chocolate Ice Cream Kottu", price: 950, img: images.iceCream },
          { title: "Cheese Ice Cream Kottu", price: 950, img: images.iceCream }
        ]
      }
    ]
  },
  {
    category: "Desserts",
    image: images.desserts,
    use_subcategories: 0,
    items: [
      { title: "Yogurt Cup", price: 100, img: images.desserts },
      { title: "Biscuit Pudding Cup", price: 250, img: images.desserts },
      { title: "Watalappan Cup", price: 250, img: images.desserts },
      { title: "Watalappan Served", price: 300, img: images.desserts },
      { title: "Cream Caramel Served", price: 300, img: images.desserts },
      { title: "Fruit Salad", price: 250, img: images.desserts },
      { title: "Fruit Salad + Ice Cream", price: 350, img: images.desserts }
    ]
  }
];

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ id: this.lastID, changes: this.changes });
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => err ? reject(err) : resolve(row));
  });
}

async function seed() {
  try {
    // 1. Get Grand Oceanpark Restaurant ID
    const restaurant = await get("SELECT id FROM restaurants WHERE name = 'Grand Oceanpark Restaurant' LIMIT 1");
    if (!restaurant) {
      console.log("Restaurant not found. Please ensure 'Grand Oceanpark Restaurant' exists.");
      return;
    }
    const restId = restaurant.id;

    // 2. Clear existing categories/items for this restaurant
    console.log("Clearing old menu data...");
    await run("DELETE FROM category_items WHERE restaurant_id = ?", [restId]);
    await run("DELETE FROM subcategories WHERE restaurant_id = ?", [restId]);
    await run("DELETE FROM categories WHERE restaurant_id = ?", [restId]);

    // 3. Insert new data
    console.log("Inserting new menu data...");
    for (let i = 0; i < menuData.length; i++) {
      const cat = menuData[i];
      const slug = cat.category.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      
      const { id: catId } = await run(
        "INSERT INTO categories (label, slug, image, sort, restaurant_id, use_subcategories) VALUES (?, ?, ?, ?, ?, ?)",
        [cat.category, slug, cat.image, i, restId, cat.use_subcategories]
      );
      
      console.log(`Created Category: ${cat.category}`);

      if (cat.use_subcategories && cat.subcategories) {
        for (let j = 0; j < cat.subcategories.length; j++) {
          const sub = cat.subcategories[j];
          const { id: subId } = await run(
            "INSERT INTO subcategories (category_id, restaurant_id, label, image, sort, enabled) VALUES (?, ?, ?, ?, ?, ?)",
            [catId, restId, sub.label, "", j, 1]
          );

          for (let k = 0; k < sub.items.length; k++) {
            const item = sub.items[k];
            await run(
              "INSERT INTO category_items (category_id, subcategory_id, restaurant_id, title, description, price, image, sort, enabled, allow_half, allow_full, is_best_seller) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
              [catId, subId, restId, item.title, "Delicious freshly prepared dish.", item.price, item.img, k, 1, 0, 1, k === 0 ? 1 : 0]
            );
          }
        }
      } else if (cat.items) {
        for (let k = 0; k < cat.items.length; k++) {
          const item = cat.items[k];
          await run(
            "INSERT INTO category_items (category_id, subcategory_id, restaurant_id, title, description, price, image, sort, enabled, allow_half, allow_full, is_best_seller) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [catId, null, restId, item.title, "Delicious freshly prepared dish.", item.price, item.img, k, 1, 0, 1, k === 0 ? 1 : 0]
          );
        }
      }
    }
    
    console.log("Menu successfully updated for Grand Oceanpark Restaurant!");
  } catch (error) {
    console.error("Error seeding data:", error);
  } finally {
    db.close();
  }
}

seed();

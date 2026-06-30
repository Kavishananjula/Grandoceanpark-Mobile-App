const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const db = new sqlite3.Database(path.join(__dirname, 'db.sqlite'));

const imgs = {
  cat_breakfast: "https://images.unsplash.com/photo-1533089860892-a7c6f0a88666",
  cat_main: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1",
  cat_kottu: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd",
  cat_snacks: "https://images.unsplash.com/photo-1626074353765-517a681e40be",
  cat_drinks: "https://images.unsplash.com/photo-1513558161293-cdaf76589bbe",
  cat_tea: "https://images.unsplash.com/photo-1511920170033-f8396924c348",
  cat_icecream: "https://images.unsplash.com/photo-1570197781417-0a5f0e30349c",
  cat_desserts: "https://images.unsplash.com/photo-1551024506-0bccd828d307",

  sub_ricecurry: "https://images.unsplash.com/photo-1601050638917-3af06dc2072e",
  sub_friedrice: "https://images.unsplash.com/photo-1603133872878-684f208fb84b",
  sub_noodles: "https://images.unsplash.com/photo-1585032226651-759b368d7246",
  sub_shorteats: "https://images.unsplash.com/photo-1605333385750-f705199dc6cc",
  sub_omelette: "https://images.unsplash.com/photo-1510693214815-460d3fc0e782",
  sub_extras: "https://images.unsplash.com/photo-1588166524941-3bf61a9c41db",

  sub_shakes: "https://images.unsplash.com/photo-1572490122747-3968b75cc699",
  sub_lassi: "https://images.unsplash.com/photo-1546173159-315724a31696",
  sub_juice: "https://images.unsplash.com/photo-1600271886742-f049cd451bba",
  sub_mojito: "https://images.unsplash.com/photo-1551538827-9c037cb4f32a",
  sub_cans: "https://images.unsplash.com/photo-1622483767028-3f66f32aef97",
  sub_bottles: "https://images.unsplash.com/photo-1581006852262-e4307cf6283a",
  sub_tea: "https://images.unsplash.com/photo-1576092768241-dec231879fc3",
  sub_coffee: "https://images.unsplash.com/photo-1510591509098-f4fdc6d0ff04",
  sub_sundaes: "https://images.unsplash.com/photo-1563805042-7684c8e9e533",
  sub_scoop: "https://images.unsplash.com/photo-1559703248-dcaaec9fab78",

  item_parata: "https://images.unsplash.com/photo-1606491956689-2ea866880c84",
  item_spaghetti: "https://images.unsplash.com/photo-1551183053-bf91a1d81141",
  item_chicken_curry: "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398",
  item_fish_curry: "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2",
  item_veg_rice: "https://images.unsplash.com/photo-1512058564366-18510be2db19",
  item_chicken_rice: "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d",
  item_seafood_rice: "https://images.unsplash.com/photo-1550802213-94c3ce7d3635",
  item_biriyani: "https://images.unsplash.com/photo-1563379091339-03b21bc4a4f8",
  item_chicken_kottu: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1",
  item_seafood_kottu: "https://images.unsplash.com/photo-1551491707-de5363365bca",
  item_cheese_kottu: "https://images.unsplash.com/photo-1548369937-47519962c11a",
  item_fries: "https://images.unsplash.com/photo-1576107232684-1279f390859f",
  item_hotdog: "https://images.unsplash.com/photo-1619740455993-9e612b1af08a",
  item_pudding: "https://images.unsplash.com/photo-1600494498522-a9829cd781c7",
  item_icedcoffee: "https://images.unsplash.com/photo-1517701604599-bb29b565090c",
  item_capuccino: "https://images.unsplash.com/photo-1534040385115-33dcb3acba5b"
};

const menuData = [
  {
    category: "Breakfast", image: imgs.cat_breakfast, use_subcategories: 0,
    items: [
      { title: "Parata (2 Nos) + Egg Parata (1 Nos)", price: 500, img: imgs.item_parata },
      { title: "Kiribath (2 Pcs) + Pol Roti (2 Pcs)", price: 500, img: imgs.sub_ricecurry },
      { title: "Pol Roti (2 Pcs)", price: 500, img: imgs.item_parata },
      { title: "Egg Hoppers (1) + Plain Hoppers (3)", price: 500, img: imgs.cat_snacks },
      { title: "Spaghetti", price: 1300, img: imgs.item_spaghetti }
    ]
  },
  {
    category: "Main Meals", image: imgs.cat_main, use_subcategories: 1,
    subcategories: [
      {
        label: "Rice & Curry", image: imgs.sub_ricecurry,
        items: [
          { title: "Vegetable Rice & Curry (Plated)", price: 500, img: imgs.item_veg_rice },
          { title: "Chicken Rice & Curry (Plated)", price: 600, img: imgs.item_chicken_curry },
          { title: "Fish Rice & Curry (Plated)", price: 600, img: imgs.item_fish_curry },
          { title: "Pork Rice & Curry (Plated)", price: 750, img: imgs.item_chicken_curry },
          { title: "Special Chicken Rice & Curry", price: 750, img: imgs.item_chicken_curry },
          { title: "Special Fish Rice & Curry", price: 750, img: imgs.item_fish_curry },
          { title: "Special Pork Rice & Curry", price: 850, img: imgs.item_chicken_curry }
        ]
      },
      {
        label: "Fried Rice", image: imgs.sub_friedrice,
        items: [
          { title: "Vegetable & Egg Fried Rice (Small)", price: 700, img: imgs.item_veg_rice },
          { title: "Chicken Fried Rice (Small)", price: 900, img: imgs.item_chicken_rice },
          { title: "Sea Food Fried Rice (Small)", price: 1000, img: imgs.item_seafood_rice },
          { title: "Mixed Fried Rice (Small)", price: 1250, img: imgs.item_seafood_rice },
          { title: "Special Grand Fried Rice (Small)", price: 1500, img: imgs.item_chicken_rice },
          { title: "Chicken Biriyani (Small)", price: 1200, img: imgs.item_biriyani },
          { title: "Vegetable & Egg Fried Rice (Medium)", price: 1200, img: imgs.item_veg_rice },
          { title: "Chicken Fried Rice (Medium)", price: 1600, img: imgs.item_chicken_rice },
          { title: "Sea Food Fried Rice (Medium)", price: 1800, img: imgs.item_seafood_rice },
          { title: "Mixed Fried Rice (Medium)", price: 2300, img: imgs.item_seafood_rice },
          { title: "Special Grand Fried Rice (Medium)", price: 2800, img: imgs.item_chicken_rice },
          { title: "Chicken Biriyani (Medium)", price: 2200, img: imgs.item_biriyani },
          { title: "Vegetable & Egg Fried Rice (Large)", price: 1800, img: imgs.item_veg_rice },
          { title: "Chicken Fried Rice (Large)", price: 2400, img: imgs.item_chicken_rice },
          { title: "Sea Food Fried Rice (Large)", price: 2700, img: imgs.item_seafood_rice },
          { title: "Mixed Fried Rice (Large)", price: 3450, img: imgs.item_seafood_rice },
          { title: "Special Grand Fried Rice (Large)", price: 4200, img: imgs.item_chicken_rice },
          { title: "Chicken Biriyani (Large)", price: 3300, img: imgs.item_biriyani }
        ]
      },
      {
        label: "Fried Noodles", image: imgs.sub_noodles,
        items: [
          { title: "Vegetable & Egg Fried Noodles (Small)", price: 700, img: imgs.sub_noodles },
          { title: "Chicken Fried Noodles (Small)", price: 900, img: imgs.item_chicken_rice },
          { title: "Sea Food Fried Noodles (Small)", price: 1000, img: imgs.item_seafood_rice },
          { title: "Mixed Fried Noodles (Small)", price: 1250, img: imgs.item_seafood_rice },
          { title: "Special Grand Fried Noodles (Small)", price: 1500, img: imgs.item_chicken_rice },
          { title: "Vegetable & Egg Fried Noodles (Medium)", price: 1200, img: imgs.sub_noodles },
          { title: "Chicken Fried Noodles (Medium)", price: 1600, img: imgs.item_chicken_rice },
          { title: "Sea Food Fried Noodles (Medium)", price: 1800, img: imgs.item_seafood_rice },
          { title: "Mixed Fried Noodles (Medium)", price: 2300, img: imgs.item_seafood_rice },
          { title: "Special Grand Fried Noodles (Medium)", price: 2800, img: imgs.item_chicken_rice },
          { title: "Vegetable & Egg Fried Noodles (Large)", price: 1800, img: imgs.sub_noodles },
          { title: "Chicken Fried Noodles (Large)", price: 2400, img: imgs.item_chicken_rice },
          { title: "Sea Food Fried Noodles (Large)", price: 2700, img: imgs.item_seafood_rice },
          { title: "Mixed Fried Noodles (Large)", price: 3450, img: imgs.item_seafood_rice },
          { title: "Special Grand Fried Noodles (Large)", price: 4200, img: imgs.item_chicken_rice }
        ]
      }
    ]
  },
  {
    category: "Kottu", image: imgs.cat_kottu, use_subcategories: 1,
    subcategories: [
      {
        label: "Small", image: imgs.cat_kottu,
        items: [
          { title: "Vegetable & Egg Kottu", price: 700, img: imgs.cat_kottu },
          { title: "Chicken Kottu", price: 900, img: imgs.item_chicken_kottu },
          { title: "Sea Food Kottu", price: 1000, img: imgs.item_seafood_kottu },
          { title: "Cheese Kottu", price: 1200, img: imgs.item_cheese_kottu },
          { title: "Beef Kottu", price: 1200, img: imgs.item_chicken_kottu },
          { title: "Mixed Kottu", price: 1250, img: imgs.item_seafood_kottu },
          { title: "Special Grand Kottu", price: 1500, img: imgs.item_chicken_kottu }
        ]
      },
      {
        label: "Medium", image: imgs.item_chicken_kottu,
        items: [
          { title: "Vegetable & Egg Kottu", price: 1200, img: imgs.cat_kottu },
          { title: "Chicken Kottu", price: 1600, img: imgs.item_chicken_kottu },
          { title: "Sea Food Kottu", price: 1800, img: imgs.item_seafood_kottu },
          { title: "Cheese Kottu", price: 2200, img: imgs.item_cheese_kottu },
          { title: "Beef Kottu", price: 2200, img: imgs.item_chicken_kottu },
          { title: "Mixed Kottu", price: 2300, img: imgs.item_seafood_kottu },
          { title: "Special Grand Kottu", price: 2800, img: imgs.item_chicken_kottu }
        ]
      },
      {
        label: "Large", image: imgs.item_cheese_kottu,
        items: [
          { title: "Vegetable & Egg Kottu", price: 1800, img: imgs.cat_kottu },
          { title: "Chicken Kottu", price: 2400, img: imgs.item_chicken_kottu },
          { title: "Sea Food Kottu", price: 2700, img: imgs.item_seafood_kottu },
          { title: "Cheese Kottu", price: 3300, img: imgs.item_cheese_kottu },
          { title: "Beef Kottu", price: 3300, img: imgs.item_chicken_kottu },
          { title: "Mixed Kottu", price: 3450, img: imgs.item_seafood_kottu },
          { title: "Special Grand Kottu", price: 4200, img: imgs.item_chicken_kottu }
        ]
      }
    ]
  },
  {
    category: "Appetizers & Snacks", image: imgs.cat_snacks, use_subcategories: 1,
    subcategories: [
      {
        label: "Short Eats", image: imgs.sub_shorteats,
        items: [
          { title: "Vegetable Rotti", price: 120, img: imgs.cat_snacks },
          { title: "Egg Rotti", price: 120, img: imgs.cat_snacks },
          { title: "Fish Rotti", price: 120, img: imgs.cat_snacks },
          { title: "Chicken Rotti", price: 120, img: imgs.cat_snacks },
          { title: "Vegetable Roll", price: 120, img: imgs.sub_shorteats },
          { title: "Egg Roll", price: 120, img: imgs.sub_shorteats },
          { title: "Fish Roll", price: 120, img: imgs.sub_shorteats },
          { title: "Chicken Roll", price: 120, img: imgs.sub_shorteats },
          { title: "Hot Dog", price: 350, img: imgs.item_hotdog },
          { title: "Chicken Bun", price: 140, img: imgs.item_hotdog },
          { title: "Egg Bun", price: 140, img: imgs.item_hotdog },
          { title: "Fish Bun", price: 140, img: imgs.item_hotdog },
          { title: "French Fries", price: 700, img: imgs.item_fries }
        ]
      },
      {
        label: "Omelette", image: imgs.sub_omelette,
        items: [
          { title: "Savoury Omelette", price: 550, img: imgs.sub_omelette },
          { title: "Cheese Omelette", price: 850, img: imgs.sub_omelette }
        ]
      },
      {
        label: "Extras", image: imgs.sub_extras,
        items: [
          { title: "Cashew Curry", price: 1200, img: imgs.sub_extras },
          { title: "Fried Fish", price: 900, img: imgs.item_fish_curry },
          { title: "Chicken Devilled", price: 900, img: imgs.item_chicken_curry },
          { title: "Fish Devilled", price: 900, img: imgs.item_fish_curry },
          { title: "Prawns Devilled", price: 1200, img: imgs.item_fish_curry },
          { title: "Pork Devilled", price: 550, img: imgs.item_chicken_curry },
          { title: "Cuttlefish Devilled", price: 850, img: imgs.item_fish_curry }
        ]
      }
    ]
  },
  {
    category: "Drinks", image: imgs.cat_drinks, use_subcategories: 1,
    subcategories: [
      {
        label: "Milkshakes", image: imgs.sub_shakes,
        items: [
          { title: "Vanilla Milkshake", price: 450, img: imgs.sub_shakes },
          { title: "Chocolate Milkshake", price: 450, img: imgs.sub_shakes },
          { title: "Strawberry Milkshake", price: 500, img: imgs.sub_shakes },
          { title: "Caramel Milkshake", price: 500, img: imgs.sub_shakes },
          { title: "Banana Milkshake", price: 450, img: imgs.sub_shakes },
          { title: "Mango Milkshake", price: 450, img: imgs.sub_shakes }
        ]
      },
      {
        label: "Lassi", image: imgs.sub_lassi,
        items: [
          { title: "Plain Lassi", price: 450, img: imgs.sub_lassi },
          { title: "Mango Lassi", price: 500, img: imgs.sub_lassi },
          { title: "Passion Lassi", price: 500, img: imgs.sub_lassi }
        ]
      },
      {
        label: "Faluda", image: imgs.sub_lassi,
        items: [
          { title: "Plain Faluda", price: 300, img: imgs.sub_lassi },
          { title: "Faluda + Ice Cream", price: 450, img: imgs.sub_lassi }
        ]
      },
      {
        label: "Fruit Juices", image: imgs.sub_juice,
        items: [
          { title: "Lime Juice", price: 550, img: imgs.sub_juice },
          { title: "Lime Soda", price: 550, img: imgs.sub_juice },
          { title: "Passion Fruit Juice", price: 450, img: imgs.sub_juice },
          { title: "Avocado Juice", price: 550, img: imgs.sub_juice },
          { title: "Pineapple Juice", price: 550, img: imgs.sub_juice },
          { title: "Mango Juice", price: 800, img: imgs.sub_juice },
          { title: "Melon Juice", price: 450, img: imgs.sub_juice },
          { title: "Mixed Fruit Juice", price: 550, img: imgs.sub_juice },
          { title: "Mandarin Juice", price: 800, img: imgs.sub_juice },
          { title: "Wood Apple Juice", price: 450, img: imgs.sub_juice },
          { title: "Orange Juice", price: 800, img: imgs.sub_juice },
          { title: "Papaya Juice", price: 400, img: imgs.sub_juice },
          { title: "Sunquick", price: 300, img: imgs.sub_juice },
          { title: "Passion & Lime Juice", price: 650, img: imgs.sub_juice }
        ]
      },
      {
        label: "Mojito", image: imgs.sub_mojito,
        items: [
          { title: "Lime Mojito", price: 850, img: imgs.sub_mojito },
          { title: "Carrot & Ginger Mojito", price: 850, img: imgs.sub_mojito },
          { title: "Mandarin Mojito", price: 850, img: imgs.sub_mojito },
          { title: "Watermelon Mojito", price: 850, img: imgs.sub_mojito },
          { title: "Black Mojito", price: 750, img: imgs.sub_mojito },
          { title: "Mango Mojito", price: 750, img: imgs.sub_mojito },
          { title: "Passion Fruit Mojito", price: 850, img: imgs.sub_mojito },
          { title: "Blue Wave Mojito", price: 900, img: imgs.sub_mojito }
        ]
      },
      {
        label: "Yoghurt Drinks", image: imgs.sub_lassi,
        items: [
          { title: "Vanilla Yoghurt", price: 200, img: imgs.sub_lassi },
          { title: "Strawberry Yoghurt", price: 200, img: imgs.sub_lassi },
          { title: "Blue Berry Yoghurt", price: 200, img: imgs.sub_lassi },
          { title: "Mango Yoghurt", price: 200, img: imgs.sub_lassi }
        ]
      },
      {
        label: "Energy Drinks", image: imgs.sub_cans,
        items: [
          { title: "Spinner", price: 400, img: imgs.sub_cans },
          { title: "Ride", price: 400, img: imgs.sub_cans },
          { title: "100 Plus", price: 700, img: imgs.sub_cans },
          { title: "Red Bull", price: 750, img: imgs.sub_cans },
          { title: "Monster", price: 750, img: imgs.sub_cans }
        ]
      },
      {
        label: "Canned Drinks", image: imgs.sub_cans,
        items: [
          { title: "Suncrush Red Apple", price: 200, img: imgs.sub_cans },
          { title: "Suncrush Green Apple", price: 200, img: imgs.sub_cans },
          { title: "Suncrush Grapes", price: 200, img: imgs.sub_cans },
          { title: "Suncrush Ginger Beer", price: 200, img: imgs.sub_cans },
          { title: "Coca Cola Can", price: 350, img: imgs.sub_cans },
          { title: "Sprite Can", price: 350, img: imgs.sub_cans }
        ]
      },
      {
        label: "Bottled Drinks", image: imgs.sub_bottles,
        items: [
          { title: "Mineral Water (Small)", price: 100, img: imgs.sub_bottles },
          { title: "Soda (Small)", price: 230, img: imgs.sub_bottles },
          { title: "Coca Cola (Small)", price: 230, img: imgs.sub_bottles },
          { title: "Sprite (Small)", price: 230, img: imgs.sub_bottles },
          { title: "Ginger Beer (Small)", price: 230, img: imgs.sub_bottles },
          { title: "Orange Crush (Small)", price: 280, img: imgs.sub_bottles },
          { title: "Cream Soda (Small)", price: 280, img: imgs.sub_bottles },
          { title: "Fanta (Small)", price: 280, img: imgs.sub_bottles },
          { title: "Mineral Water (1L)", price: 200, img: imgs.sub_bottles },
          { title: "Soda (1L)", price: 380, img: imgs.sub_bottles },
          { title: "Coca Cola (1L)", price: 380, img: imgs.sub_bottles },
          { title: "Sprite (1L)", price: 380, img: imgs.sub_bottles },
          { title: "Ginger Beer (1L)", price: 380, img: imgs.sub_bottles },
          { title: "Orange Crush (1L)", price: 380, img: imgs.sub_bottles },
          { title: "Cream Soda (1L)", price: 380, img: imgs.sub_bottles },
          { title: "Fanta (1L)", price: 380, img: imgs.sub_bottles },
          { title: "Mineral Water (1.5L)", price: 250, img: imgs.sub_bottles },
          { title: "Soda (1.5L)", price: 480, img: imgs.sub_bottles },
          { title: "Coca Cola (1.5L)", price: 480, img: imgs.sub_bottles },
          { title: "Sprite (1.5L)", price: 480, img: imgs.sub_bottles },
          { title: "Ginger Beer (1.5L)", price: 480, img: imgs.sub_bottles },
          { title: "Orange Crush (1.5L)", price: 480, img: imgs.sub_bottles },
          { title: "Cream Soda (1.5L)", price: 480, img: imgs.sub_bottles },
          { title: "Fanta (1.5L)", price: 480, img: imgs.sub_bottles }
        ]
      }
    ]
  },
  {
    category: "Tea & Coffee", image: imgs.cat_tea, use_subcategories: 1,
    subcategories: [
      {
        label: "Tea", image: imgs.sub_tea,
        items: [
          { title: "Black Tea", price: 200, img: imgs.sub_tea },
          { title: "Milk Tea", price: 400, img: imgs.sub_tea },
          { title: "Cardamom Tea", price: 400, img: imgs.sub_tea },
          { title: "Green Tea", price: 350, img: imgs.sub_tea },
          { title: "Cinnamon Tea", price: 350, img: imgs.sub_tea },
          { title: "Lemon Tea", price: 350, img: imgs.sub_tea },
          { title: "Ginger Tea", price: 350, img: imgs.sub_tea },
          { title: "Mint Tea", price: 350, img: imgs.sub_tea },
          { title: "Strawberry Tea", price: 350, img: imgs.sub_tea },
          { title: "Herbal Tea", price: 350, img: imgs.sub_tea },
          { title: "Ice Tea", price: 500, img: imgs.sub_tea },
          { title: "Chai Masala Tea", price: 400, img: imgs.sub_tea }
        ]
      },
      {
        label: "Coffee", image: imgs.sub_coffee,
        items: [
          { title: "Espresso", price: 400, img: imgs.sub_coffee },
          { title: "Cappuccino", price: 500, img: imgs.item_capuccino },
          { title: "Cafe Latte", price: 500, img: imgs.item_capuccino },
          { title: "Hot Chocolate", price: 400, img: imgs.item_capuccino },
          { title: "Americano", price: 400, img: imgs.sub_coffee },
          { title: "Cafe Mocha", price: 400, img: imgs.item_capuccino },
          { title: "Mug Of Nescafe", price: 500, img: imgs.sub_coffee },
          { title: "Mug Of Hot Milo", price: 550, img: imgs.sub_coffee },
          { title: "Iced Milo", price: 600, img: imgs.item_icedcoffee },
          { title: "Iced Coffee", price: 400, img: imgs.item_icedcoffee },
          { title: "Iced Coffee With Ice Cream", price: 500, img: imgs.item_icedcoffee }
        ]
      }
    ]
  },
  {
    category: "Ice Cream", image: imgs.cat_icecream, use_subcategories: 1,
    subcategories: [
      {
        label: "Classic", image: imgs.cat_icecream,
        items: [
          { title: "Vanilla", price: 400, img: imgs.cat_icecream },
          { title: "Chocolate", price: 400, img: imgs.cat_icecream },
          { title: "Fruit & Nut", price: 500, img: imgs.cat_icecream }
        ]
      },
      {
        label: "Sundaes", image: imgs.sub_sundaes,
        items: [
          { title: "Little Rainbow", price: 500, img: imgs.sub_sundaes },
          { title: "Double Delight", price: 550, img: imgs.sub_sundaes },
          { title: "Cookie & Cream", price: 700, img: imgs.sub_sundaes },
          { title: "Golden Rush", price: 500, img: imgs.sub_sundaes },
          { title: "The Frozen Affairs", price: 600, img: imgs.sub_sundaes },
          { title: "Choco Blish", price: 550, img: imgs.sub_sundaes },
          { title: "Kiddo Special", price: 700, img: imgs.sub_sundaes },
          { title: "Mango Fusion", price: 550, img: imgs.sub_sundaes },
          { title: "Strawberry Sundae", price: 600, img: imgs.sub_sundaes },
          { title: "Mega Earthquake", price: 1350, img: imgs.sub_sundaes },
          { title: "The Rock", price: 900, img: imgs.sub_sundaes },
          { title: "Nutty Delight", price: 700, img: imgs.sub_sundaes },
          { title: "Berry Bomb", price: 600, img: imgs.sub_sundaes },
          { title: "Faluda Fantasy", price: 650, img: imgs.sub_sundaes },
          { title: "Unicorn Fairystyle", price: 1850, img: imgs.sub_sundaes },
          { title: "Banana Split", price: 750, img: imgs.sub_sundaes },
          { title: "Grand Special Coffee Delight", price: 900, img: imgs.sub_sundaes }
        ]
      },
      {
        label: "Single Scoop", image: imgs.sub_scoop,
        items: [
          { title: "Cone - Vanilla", price: 150, img: imgs.sub_scoop },
          { title: "Cone - Chocolate", price: 150, img: imgs.sub_scoop },
          { title: "Cone - Strawberry", price: 180, img: imgs.sub_scoop },
          { title: "Cone - Fruit & Nut", price: 180, img: imgs.sub_scoop },
          { title: "Cone - Mango", price: 180, img: imgs.sub_scoop },
          { title: "Cone - Twist", price: 350, img: imgs.sub_scoop },
          { title: "Cone - Hakuru Mix", price: 350, img: imgs.sub_scoop },
          { title: "Cone - Cookie & Cream", price: 350, img: imgs.sub_scoop },
          { title: "Cone - Verry Berry", price: 350, img: imgs.sub_scoop },
          { title: "Dish - Vanilla", price: 250, img: imgs.sub_scoop },
          { title: "Dish - Chocolate", price: 250, img: imgs.sub_scoop },
          { title: "Dish - Strawberry", price: 280, img: imgs.sub_scoop }
        ]
      },
      {
        label: "Ice Cream Kottu", image: imgs.sub_sundaes,
        items: [
          { title: "Fruits Ice Cream Kottu", price: 950, img: imgs.sub_sundaes },
          { title: "Cookies Ice Cream Kottu", price: 950, img: imgs.sub_sundaes },
          { title: "Peanut Ice Cream Kottu", price: 950, img: imgs.sub_sundaes },
          { title: "Chocolate Ice Cream Kottu", price: 950, img: imgs.sub_sundaes },
          { title: "Cheese Ice Cream Kottu", price: 950, img: imgs.sub_sundaes }
        ]
      }
    ]
  },
  {
    category: "Desserts", image: imgs.cat_desserts, use_subcategories: 0,
    items: [
      { title: "Yogurt Cup", price: 100, img: imgs.item_pudding },
      { title: "Biscuit Pudding Cup", price: 250, img: imgs.item_pudding },
      { title: "Watalappan Cup", price: 250, img: imgs.cat_desserts },
      { title: "Watalappan Served", price: 300, img: imgs.cat_desserts },
      { title: "Cream Caramel Served", price: 300, img: imgs.cat_desserts },
      { title: "Fruit Salad", price: 250, img: imgs.item_pudding },
      { title: "Fruit Salad + Ice Cream", price: 350, img: imgs.item_pudding }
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
    const restaurant = await get("SELECT id FROM restaurants WHERE name = 'Grand Oceanpark Restaurant' LIMIT 1");
    if (!restaurant) return console.log("Restaurant not found.");
    const restId = restaurant.id;

    await run("DELETE FROM category_items WHERE restaurant_id = ?", [restId]);
    await run("DELETE FROM subcategories WHERE restaurant_id = ?", [restId]);
    await run("DELETE FROM categories WHERE restaurant_id = ?", [restId]);

    for (let i = 0; i < menuData.length; i++) {
      const cat = menuData[i];
      const slug = cat.category.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const { id: catId } = await run(
        "INSERT INTO categories (label, slug, image, sort, restaurant_id, use_subcategories) VALUES (?, ?, ?, ?, ?, ?)",
        [cat.category, slug, cat.image, i, restId, cat.use_subcategories]
      );
      
      if (cat.use_subcategories && cat.subcategories) {
        for (let j = 0; j < cat.subcategories.length; j++) {
          const sub = cat.subcategories[j];
          const { id: subId } = await run(
            "INSERT INTO subcategories (category_id, restaurant_id, label, image, sort, enabled) VALUES (?, ?, ?, ?, ?, ?)",
            [catId, restId, sub.label, sub.image || cat.image, j, 1]
          );

          for (let k = 0; k < sub.items.length; k++) {
            const item = sub.items[k];
            await run(
              "INSERT INTO category_items (category_id, subcategory_id, restaurant_id, title, description, price, image, sort, enabled, allow_half, allow_full, is_best_seller) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
              [catId, subId, restId, item.title, "Delicious freshly prepared dish.", item.price, item.img || sub.image, k, 1, 0, 1, k === 0 ? 1 : 0]
            );
          }
        }
      } else if (cat.items) {
        for (let k = 0; k < cat.items.length; k++) {
          const item = cat.items[k];
          await run(
            "INSERT INTO category_items (category_id, subcategory_id, restaurant_id, title, description, price, image, sort, enabled, allow_half, allow_full, is_best_seller) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [catId, null, restId, item.title, "Delicious freshly prepared dish.", item.price, item.img || cat.image, k, 1, 0, 1, k === 0 ? 1 : 0]
          );
        }
      }
    }
    console.log("Menu successfully updated with distinctive images!");
  } catch (error) {
    console.error("Error seeding data:", error);
  } finally {
    db.close();
  }
}

seed();

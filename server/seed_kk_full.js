const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('server/db.sqlite');

const restaurant = {
  name: "K & K Resort",
  owner_name: "Kavishan & Kasun",
  email: "contact@kkresort.com",
  phone: "0771234567",
  address: "Coastal Road, Matara",
  city: "Matara",
  category: "Luxury Resort & Spa",
  status: "active",
  created_at: Date.now()
};

const categories = [
  { label: "Signature Mains", slug: "signature-mains", image: "https://images.unsplash.com/photo-1504674900247-0877df9cc836" },
  { label: "Ocean Appetizers", slug: "ocean-appetizers", image: "https://images.unsplash.com/photo-1544025162-d76694265947" },
  { label: "Sweet Paradise", slug: "sweet-paradise", image: "https://images.unsplash.com/photo-1563729784474-d77dbb933a9e" },
  { label: "Tropical Sips", slug: "tropical-sips", image: "https://images.unsplash.com/photo-1513558161293-cdaf76589bbe" }
];

const items = [
  // Signature Mains
  { cat: "Signature Mains", title: "Grilled Lobster Platter", desc: "Fresh lobster with lemon garlic butter and herbs.", price: 8500, image: "https://images.unsplash.com/photo-1551491707-de5363365bca", best: 1, half: 0 },
  { cat: "Signature Mains", title: "Wagyu Ribeye Steak", desc: "Premium marble score 9+ Wagyu beef with truffle mash.", price: 12500, image: "https://images.unsplash.com/photo-1546833999-b9f581a1996d", best: 1, half: 0 },
  { cat: "Signature Mains", title: "Sri Lankan Crab Curry", desc: "Traditional spicy lagoon crab with steamed basmati rice.", price: 4200, image: "https://images.unsplash.com/photo-1588166524941-3bf61a9c41db", best: 0, half: 1 },
  { cat: "Signature Mains", title: "Pan Seared Sea Bass", desc: "Wild caught sea bass with saffron risotto.", price: 3800, image: "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2", best: 0, half: 0 },
  { cat: "Signature Mains", title: "Lamb Shank Rogan Josh", desc: "Slow cooked lamb in aromatic kashmiri spices.", price: 3400, image: "https://images.unsplash.com/photo-1544025162-d76694265947", best: 0, half: 1 },

  // Ocean Appetizers
  { cat: "Ocean Appetizers", title: "Crispy Calamari Rings", desc: "Golden fried calamari with tartare sauce.", price: 1850, image: "https://images.unsplash.com/photo-1604909053196-22bb8c34e9a2", best: 1, half: 0 },
  { cat: "Ocean Appetizers", title: "Truffle Parmesan Fries", desc: "Crispy skin-on fries with truffle oil and parmesan.", price: 1200, image: "https://images.unsplash.com/photo-1573080496219-bb080dd4f877", best: 0, half: 1 },
  { cat: "Ocean Appetizers", title: "Seafood Spring Rolls", desc: "Hand-rolled rolls with shrimp and crab filling.", price: 1400, image: "https://images.unsplash.com/photo-1544025162-d76694265947", best: 0, half: 1 },
  { cat: "Ocean Appetizers", title: "Thai Green Salad", desc: "Refreshing green papaya salad with peanuts.", price: 950, image: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd", best: 0, half: 0 },
  { cat: "Ocean Appetizers", title: "Grilled Garlic Prawns", desc: "Skewered tiger prawns with chili garlic dip.", price: 2200, image: "https://images.unsplash.com/photo-1551491707-de5363365bca", best: 1, half: 0 },

  // Sweet Paradise
  { cat: "Sweet Paradise", title: "Chocolate Lava Cake", desc: "Warm gooey center with vanilla bean gelato.", price: 1600, image: "https://images.unsplash.com/photo-1563729784474-d77dbb933a9e", best: 1, half: 0 },
  { cat: "Sweet Paradise", title: "Mango Sticky Rice", desc: "Classic Thai dessert with coconut cream.", price: 1100, image: "https://images.unsplash.com/photo-1519996529931-28324d5a630e", best: 0, half: 0 },
  { cat: "Sweet Paradise", title: "Cheesecake Sensation", desc: "Baked New York style with mixed berry compote.", price: 1450, image: "https://images.unsplash.com/photo-1533134242443-d4fd215305ad", best: 1, half: 0 },
  { cat: "Sweet Paradise", title: "Tropical Fruit Platter", desc: "Selection of seasonal exotic Sri Lankan fruits.", price: 1200, image: "https://images.unsplash.com/photo-1519996529931-28324d5a630e", best: 0, half: 1 },
  { cat: "Sweet Paradise", title: "Passion Fruit Panna Cotta", desc: "Silky smooth cream with zesty passion fruit glaze.", price: 1350, image: "https://images.unsplash.com/photo-1488477181946-6428a0291777", best: 0, half: 0 },

  // Tropical Sips
  { cat: "Tropical Sips", title: "Fresh King Coconut", desc: "Naturally chilled island refresh.", price: 350, image: "https://images.unsplash.com/photo-1513558161293-cdaf76589bbe", best: 1, half: 0 },
  { cat: "Tropical Sips", title: "Watermelon Mojito", desc: "Muddled mint and fresh watermelon with lime.", price: 1250, image: "https://images.unsplash.com/photo-1513558161293-cdaf76589bbe", best: 1, half: 0 },
  { cat: "Tropical Sips", title: "Iced Caramel Latte", desc: "Premium roast coffee with silky caramel.", price: 950, image: "https://images.unsplash.com/photo-1517701604599-bb29b565090c", best: 0, half: 0 },
  { cat: "Tropical Sips", title: "Blueberry Lagoon Smoothie", desc: "Blend of frozen berries, yogurt and honey.", price: 1150, image: "https://images.unsplash.com/photo-1553530666-ba11a9ec188f", best: 0, half: 0 },
  { cat: "Tropical Sips", title: "Island Lager (Chilled)", desc: "Ice cold premium local beer.", price: 850, image: "https://images.unsplash.com/photo-1538944744992-f0067e0616c7", best: 0, half: 0 }
];

db.serialize(() => {
  db.run("BEGIN TRANSACTION");

  // 1. Insert Restaurant
  db.run(
    "INSERT INTO restaurants(name, owner_name, email, phone, address, city, category, status, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
    [restaurant.name, restaurant.owner_name, restaurant.email, restaurant.phone, restaurant.address, restaurant.city, restaurant.category, restaurant.status, restaurant.created_at],
    function(err) {
      if (err) { console.error("Rest Error:", err); return; }
      const restId = this.lastID;
      console.log(`Created Restaurant: ${restaurant.name} (ID: ${restId})`);

      const catMap = {};
      let catsCreated = 0;

      categories.forEach(c => {
        db.run(
          "INSERT INTO categories(label, slug, image, restaurant_id) VALUES (?,?,?,?)",
          [c.label, c.slug + "-" + restId, c.image, restId],
          function(err) {
            if (err) { console.error("Cat Error:", err); return; }
            const catId = this.lastID;
            catMap[c.label] = catId;
            catsCreated++;
            console.log(`Created Category: ${c.label} (ID: ${catId})`);

            if (catsCreated === categories.length) {
              // 2. Insert Items
              items.forEach((item, idx) => {
                db.run(
                  "INSERT INTO category_items(category_id, title, description, price, image, restaurant_id, is_best_seller, allow_half) VALUES (?,?,?,?,?,?,?,?)",
                  [catMap[item.cat], item.title, item.desc, item.price, item.image, restId, item.best, item.half],
                  function(err) {
                    if (err) console.error("Item Error:", err);
                    else console.log(`Created Item: ${item.title}`);

                    if (idx === items.length - 1) {
                      db.run("COMMIT");
                      console.log("\n✅ ALL SEED DATA CREATED SUCCESSFULLY!");
                      db.close();
                    }
                  }
                );
              });
            }
          }
        );
      });
    }
  );
});

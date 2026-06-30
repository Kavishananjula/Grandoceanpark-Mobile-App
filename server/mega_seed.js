const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('server/db.sqlite');

const RESTAURANTS = [
  { name: "Ocean Breeze", cuisine: "Seafood & Coastal", city: "Galle", phone: "0911234561", image: "https://images.unsplash.com/photo-1544025162-d76694265947" },
  { name: "Spice Garden", cuisine: "Indian & Asian", city: "Kandy", phone: "0811234562", image: "https://images.unsplash.com/photo-1588166524941-3bf61a9c41db" },
  { name: "Pizza Palazzo", cuisine: "Italian & Mediterranean", city: "Colombo", phone: "0111234563", image: "https://images.unsplash.com/photo-1513104890138-7c749659a591" },
  { name: "Golden Dragon", cuisine: "Chinese & Fusion", city: "Negombo", phone: "0311234564", image: "https://images.unsplash.com/photo-1525755662778-989d0524087e" },
  { name: "Village Kitchen", cuisine: "Traditional Sri Lankan", city: "Anuradhapura", phone: "0251234565", image: "https://images.unsplash.com/photo-1601050638917-3af06dc2072e" }
];

const CAT_TEMPLATES = [
  { label: "Starters", sub: ["Hot Bites", "Salads"] },
  { label: "Main Course", sub: ["Specialties", "Classic"] }
];

const ITEM_DATA = {
  "Ocean Breeze": [
    { title: "Garlic Butter Prawns", price: 2200, img: "https://images.unsplash.com/photo-1551491707-de5363365bca" },
    { title: "Grilled Lobster Half", price: 4500, img: "https://images.unsplash.com/photo-1551491707-de5363365bca" },
    { title: "Seafood Mixed Grill", price: 3800, img: "https://images.unsplash.com/photo-1544025162-d76694265947" },
    { title: "Fish & Chips", price: 1650, img: "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2" },
    { title: "Calamari Rings", price: 1850, img: "https://images.unsplash.com/photo-1604909053196-22bb8c34e9a2" },
    { title: "Crab Curry Special", price: 3200, img: "https://images.unsplash.com/photo-1588166524941-3bf61a9c41db" },
    { title: "Clam Chowder", price: 1200, img: "https://images.unsplash.com/photo-1547592166-23ac45744acd" },
    { title: "Tuna Niçoise Salad", price: 1450, img: "https://images.unsplash.com/photo-1546793665-c74683f339c1" },
    { title: "Prawn Cocktails", price: 1100, img: "https://images.unsplash.com/photo-1551491707-de5363365bca" },
    { title: "Iced Coral Tea", price: 650, img: "https://images.unsplash.com/photo-1513558161293-cdaf76589bbe" }
  ],
  "Spice Garden": [
    { title: "Butter Chicken", price: 1850, img: "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398" },
    { title: "Tandoori Platter", price: 2800, img: "https://images.unsplash.com/photo-1610057099443-fde8c4d50f91" },
    { title: "Lamb Biryani", price: 2200, img: "https://images.unsplash.com/photo-1563379091339-03b21bc4a4f8" },
    { title: "Palak Paneer", price: 1450, img: "https://images.unsplash.com/photo-1601050638917-3af06dc2072e" },
    { title: "Garlic Naan (2pcs)", price: 450, img: "https://images.unsplash.com/photo-1626074353765-517a681e40be" },
    { title: "Samosa Plate", price: 850, img: "https://images.unsplash.com/photo-1601050638917-3af06dc2072e" },
    { title: "Dal Makhani", price: 1250, img: "https://images.unsplash.com/photo-1546833999-b9f581a1996d" },
    { title: "Peshawari Naan", price: 550, img: "https://images.unsplash.com/photo-1626074353765-517a681e40be" },
    { title: "Chicken Tikka Masala", price: 1950, img: "https://images.unsplash.com/photo-1565557623262-b51c2513a641" },
    { title: "Mango Lassi", price: 850, img: "https://images.unsplash.com/photo-1513558161293-cdaf76589bbe" }
  ],
  "Pizza Palazzo": [
    { title: "Margherita Classic", price: 1800, img: "https://images.unsplash.com/photo-1513104890138-7c749659a591" },
    { title: "Pepperoni Passion", price: 2400, img: "https://images.unsplash.com/photo-1628840042765-356cda07504e" },
    { title: "Four Cheese Pizza", price: 2600, img: "https://images.unsplash.com/photo-1513104890138-7c749659a591" },
    { title: "Spaghetti Carbonara", price: 2100, img: "https://images.unsplash.com/photo-1612874742237-6526221588e3" },
    { title: "Lasagna Bolognese", price: 2350, img: "https://images.unsplash.com/photo-1574894709920-2c3f848903c7" },
    { title: "Bruschetta (4pcs)", price: 950, img: "https://images.unsplash.com/photo-1574484284002-952d92456975" },
    { title: "Antipasto Platter", price: 1850, img: "https://images.unsplash.com/photo-1541529086526-db281c554e17" },
    { title: "Fettuccine Alfredo", price: 1950, img: "https://images.unsplash.com/photo-1645112481338-331295f6c243" },
    { title: "Tiramisu Classic", price: 1450, img: "https://images.unsplash.com/photo-1533134242443-d4fd215305ad" },
    { title: "Aperol Spritz (Non-Alc)", price: 1100, img: "https://images.unsplash.com/photo-1513558161293-cdaf76589bbe" }
  ],
  "Golden Dragon": [
    { title: "Kung Pao Chicken", price: 1650, img: "https://images.unsplash.com/photo-1525755662778-989d0524087e" },
    { title: "Dim Sum Basket (6pcs)", price: 1800, img: "https://images.unsplash.com/photo-1496116218417-1a781b1c416c" },
    { title: "Beijing Roast Duck Half", price: 5500, img: "https://images.unsplash.com/photo-1525755662778-989d0524087e" },
    { title: "Honey Glazed Pork", price: 2100, img: "https://images.unsplash.com/photo-1525755662778-989d0524087e" },
    { title: "Vegetable Lo Mein", price: 1350, img: "https://images.unsplash.com/photo-1525755662778-989d0524087e" },
    { title: "Prawn Toast", price: 1200, img: "https://images.unsplash.com/photo-1496116218417-1a781b1c416c" },
    { title: "Wonton Soup", price: 1100, img: "https://images.unsplash.com/photo-1547592166-23ac45744acd" },
    { title: "Szechuan Beef", price: 2450, img: "https://images.unsplash.com/photo-1525755662778-989d0524087e" },
    { title: "Sweet & Sour Fish", price: 1950, img: "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2" },
    { title: "Jasmine Iced Tea", price: 550, img: "https://images.unsplash.com/photo-1513558161293-cdaf76589bbe" }
  ],
  "Village Kitchen": [
    { title: "Rice & 7 Curries", price: 1650, img: "https://images.unsplash.com/photo-1601050638917-3af06dc2072e" },
    { title: "Pol Roti with Lunu Miris", price: 450, img: "https://images.unsplash.com/photo-1626074353765-517a681e40be" },
    { title: "Ambul Thiyal (Sour Fish)", price: 2100, img: "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2" },
    { title: "Dhal Curry Bowl", price: 850, img: "https://images.unsplash.com/photo-1546833999-b9f581a1996d" },
    { title: "Chicken Black Curry", price: 1850, img: "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398" },
    { title: "Watti Appa (10pcs)", price: 950, img: "https://images.unsplash.com/photo-1626074353765-517a681e40be" },
    { title: "Cashew Nut Curry", price: 1450, img: "https://images.unsplash.com/photo-1546833999-b9f581a1996d" },
    { title: "Gotukola Sambol", price: 650, img: "https://images.unsplash.com/photo-1546793665-c74683f339c1" },
    { title: "Watalappam Classic", price: 850, img: "https://images.unsplash.com/photo-1563729784474-d77dbb933a9e" },
    { title: "Ginger Beer (Local)", price: 450, img: "https://images.unsplash.com/photo-1513558161293-cdaf76589bbe" }
  ]
};

db.serialize(() => {
  db.run("BEGIN TRANSACTION");

  RESTAURANTS.forEach((r, rIdx) => {
    db.run(
      "INSERT INTO restaurants(name, city, phone, category, status, created_at) VALUES (?,?,?,?,?,?)",
      [r.name, r.city, r.phone, r.cuisine, "active", Date.now()],
      function(err) {
        if (err) return console.error(err);
        const restId = this.lastID;
        console.log(`- Created Restaurant: ${r.name} (ID: ${restId})`);

        // Create Admin User
        const username = `admin${rIdx + 1}`;
        db.run(
          "INSERT INTO users(username, password, full_name, role, restaurant_id, status, created_at) VALUES (?,?,?,?,?,?,?)",
          [username, "admin123", `${r.name} Admin`, "restaurant_admin", restId, "active", Date.now()]
        );

        // Create Categories & Subcategories
        CAT_TEMPLATES.forEach((ct, cIdx) => {
          db.run(
            "INSERT INTO categories(label, slug, image, restaurant_id) VALUES (?,?,?,?)",
            [ct.label, `${ct.label.toLowerCase().replace(/ /g, '-')}-${restId}`, r.image, restId],
            function(err) {
              if (err) return console.error(err);
              const catId = this.lastID;
              console.log(`  - Created Category: ${ct.label} (ID: ${catId})`);

              ct.sub.forEach(subLabel => {
                db.run(
                  "INSERT INTO subcategories(category_id, label, restaurant_id) VALUES (?,?,?)",
                  [catId, subLabel, restId]
                );
              });

              // Add some items to this category
              const itemsToAdd = (ITEM_DATA[r.name] || []).slice(cIdx * 5, (cIdx + 1) * 5);
              itemsToAdd.forEach((item, i) => {
                db.run(
                  "INSERT INTO category_items(category_id, title, description, price, image, restaurant_id, is_best_seller) VALUES (?,?,?,?,?,?,?)",
                  [catId, item.title, "Delicious freshly prepared dish.", item.price, item.img, restId, i === 0 ? 1 : 0]
                );
              });

              // Create some sample orders for the first category of each restaurant
              if (cIdx === 0) {
                for (let j = 1; j <= 3; j++) {
                  const now = Date.now() - (Math.random() * 86400000 * 3); // last 3 days
                  const total = 1500 + Math.random() * 3000;
                  const comm = total * 0.05;
                  const statuses = ['delivered', 'delivered', 'cancelled', 'pending'];
                  const status = statuses[Math.floor(Math.random() * statuses.length)];
                  
                  db.run(
                    "INSERT INTO orders(id, created_at, contact_name, contact_phone, contact_address, order_type, method, subtotal, total, status, last_status_at, restaurant_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                    [`SEED${restId}${j}`, now, `Sample Customer ${j}`, "0771234567", "Colombo, Sri Lanka", "delivery", "cod", total, total, status, now, restId]
                  );
                }
              }
            }
          );
        });

        if (rIdx === RESTAURANTS.length - 1) {
          db.run("COMMIT");
          console.log("\n✅ MEGA SEEDING COMPLETE!");
          console.log("-----------------------------------------");
          console.log("Logins generated: admin1 to admin5");
          console.log("Password: admin123");
          console.log("-----------------------------------------");
        }
      }
    );
  });
});

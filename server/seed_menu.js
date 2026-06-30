const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const db = new sqlite3.Database(path.join(__dirname, 'db.sqlite'));

const restaurantId = 1;

// Sample menu structure
const categories = [
  { label: 'Appetizers', slug: 'appetizers-' + Date.now(), sort: 1 },
  { label: 'Main Course', slug: 'main-course-' + Date.now(), sort: 2 },
  { label: 'Desserts', slug: 'desserts-' + Date.now(), sort: 3 },
];

const items = {
  'Appetizers': [
    { title: 'Spring Rolls (4pcs)', price: 800, description: 'Crispy spring rolls' },
    { title: 'Calamari Rings', price: 1200, description: 'Fried calamari rings' },
    { title: 'Prawn Toast', price: 950, description: 'Crispy prawn toast' },
  ],
  'Main Course': [
    { title: 'Garlic Butter Prawns', price: 2200, description: 'Succulent prawns in garlic butter' },
    { title: 'Grilled Fish Fillet', price: 1850, description: 'Fresh grilled fish fillet' },
    { title: 'Butter Chicken Curry', price: 1650, description: 'Creamy butter chicken curry' },
    { title: 'Lamb Biryani', price: 2100, description: 'Fragrant lamb biryani' },
  ],
  'Desserts': [
    { title: 'Chocolate Cake', price: 650, description: 'Rich chocolate cake' },
    { title: 'Tiramisu', price: 750, description: 'Classic Italian tiramisu' },
    { title: 'Ice Cream (Vanilla)', price: 450, description: 'Vanilla ice cream' },
  ],
};

db.serialize(() => {
  // Insert categories
  categories.forEach((cat, idx) => {
    db.run(
      'INSERT INTO categories (label, slug, sort) VALUES (?, ?, ?)',
      [cat.label, cat.slug, cat.sort],
      function(err) {
        if (err) {
          console.error(`Error creating category ${cat.label}:`, err.message);
          return;
        }
        const categoryId = this.lastID;
        console.log(`✓ Created category: ${cat.label} (ID: ${categoryId})`);
        
        // Insert items for this category
        const catItems = items[cat.label] || [];
        catItems.forEach((item, itemIdx) => {
          db.run(
            'INSERT INTO category_items (category_id, title, description, price, sort, enabled, image) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [categoryId, item.title, item.description, item.price, itemIdx, 1, '/images/placeholder.png'],
            function(err) {
              if (err) {
                console.error(`Error creating item ${item.title}:`, err.message);
                return;
              }
              console.log(`  ✓ Added item: ${item.title} (₨${item.price})`);
            }
          );
        });
      }
    );
  });
});

// Close database
setTimeout(() => {
  db.close(() => {
    console.log('\n✓ Database seeding complete!');
  });
}, 3000);

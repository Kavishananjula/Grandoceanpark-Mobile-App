const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./db.sqlite');

console.log('\n=== DATABASE CHECK ===\n');

db.all("SELECT COUNT(*) as cnt FROM categories", (err, rows) => {
  console.log(`Categories count: ${rows[0].cnt}`);
});

db.all("SELECT id, label FROM categories LIMIT 5", (err, rows) => {
  console.log('Categories sample:', rows);
});

db.all("SELECT COUNT(*) as cnt FROM category_items", (err, rows) => {
  console.log(`Items count: ${rows[0].cnt}`);
});

db.all("SELECT id, category_id, title, price FROM category_items LIMIT 5", (err, rows) => {
  console.log('Items sample:', rows);
});

setTimeout(() => {
  db.close();
  console.log('\nDone.');
}, 1000);

const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./db.sqlite');

db.all("SELECT id, label FROM categories", (err, rows) => {
  if (err) {
    console.error(err);
    return;
  }
  console.log('Categories:', rows);
});

db.all("SELECT id, title, category_id FROM category_items LIMIT 5", (err, rows) => {
  if (err) {
    console.error(err);
    return;
  }
  console.log('Items:', rows);
});

setTimeout(() => db.close(), 500);

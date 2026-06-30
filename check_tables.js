const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('server/db.sqlite');
db.all("SELECT * FROM restaurant_tables", (e, r) => {
  console.log(r);
  db.close();
});

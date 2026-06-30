const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('server/db.sqlite');

const username = "kk_admin";
const password = "kk123";
const restaurantId = 3;

db.run(
    "INSERT INTO users(username, password, full_name, role, restaurant_id, status, created_at) VALUES (?,?,?,?,?,?,?)",
    [username, password, "K & K Resort Admin", "restaurant_admin", restaurantId, "active", Date.now()],
    function(err) {
        if (err) {
            console.error("User Creation Error:", err);
        } else {
            console.log(`\n✅ Admin Account Created for K & K Resort!`);
            console.log(`-----------------------------------`);
            console.log(`Username: ${username}`);
            console.log(`Password: ${password}`);
            console.log(`-----------------------------------\n`);
        }
        db.close();
    }
);

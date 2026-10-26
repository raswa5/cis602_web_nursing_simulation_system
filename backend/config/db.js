/**
 * Maverick Nursing Center - Database Configuration
 * Handles MySQL connection with promise support for async/await
 */

const mysql = require('mysql2');
const util = require('util');

// Create MySQL connection using environment variables
const db = mysql.createConnection({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'CIS602NURSSIM'
});

// Test database connection
db.connect(err => {
  if (err) {
    console.error("❌ Database connection failed:", err.message);
    console.error("Please check your .env file and MySQL server");
    process.exit(1); // Exit if database connection fails
  }
  console.log(`✅ MySQL connected to database: ${db.config.database}`);
});

// Convert callback-based query to promise-based for async/await
// This allows us to use: await db.query() instead of callbacks
db.query = util.promisify(db.query);

module.exports = db;
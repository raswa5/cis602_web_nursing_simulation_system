// MySQL connection pool and transaction helper.

const mysql = require('mysql2');
const util = require('util');

// A pool reconnects automatically if MySQL restarts; a single connection does not.
const db = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'CIS602NURSSIM',
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_POOL_SIZE) || 10,
  // DATE columns have no time zone; as JS Dates they shift a day for users west of UTC.
  dateStrings: ['DATE']
});

db.query = util.promisify(db.query);

// Transactions must run on one dedicated connection; pooled db.query may switch connections.
db.beginTransaction = async () => {
  const conn = await db.promise().getConnection();
  try {
    await conn.beginTransaction();
  } catch (err) {
    conn.release();
    throw err;
  }
  let finished = false;
  const finish = async (action) => {
    if (finished) return;
    finished = true;
    try {
      await conn[action]();
    } finally {
      conn.release();
    }
  };
  return {
    query: async (sql, params) => (await conn.query(sql, params))[0],
    commit: () => finish('commit'),
    rollback: () => finish('rollback')
  };
};

const REQUIRED_TABLES = [
  'users', 'rooms', 'sessions', 'session_details',
  'session_detail_rooms', 'session_enrollments', 'session_feedback',
  'equipment', 'equipment_maintenance', 'standardized_patients',
  'session_detail_equipment', 'session_detail_standardized_patients'
];

// create.sql only runs on an empty volume, so columns added later are applied here.
const COLUMN_MIGRATIONS = [
  ['users', 'must_change_password', 'BOOLEAN NOT NULL DEFAULT FALSE'],
  ['users', 'temp_password_expires_at', 'TIMESTAMP NULL'],
  ['users', 'semester', 'TINYINT UNSIGNED NULL CHECK (semester BETWEEN 1 AND 4) AFTER department'],
  ['users', 'section', 'TINYINT UNSIGNED NULL CHECK (section BETWEEN 1 AND 8) AFTER semester']
];

// MySQL can take a while to run init scripts on first boot, so retry before giving up.
async function waitForDb({ retries = 30, delayMs = 2000 } = {}) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await db.query('SELECT 1');
      console.log(`MySQL connected to database: ${db.config.connectionConfig.database}`);
      break;
    } catch (err) {
      if (attempt === retries) {
        console.error('Database connection failed. Check DB_* settings in .env and that MySQL is running.');
        process.exit(1);
      }
      console.log(`Waiting for MySQL (${attempt}/${retries}): ${err.code || err.message}`);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  const rows = await db.query(
    'SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE()'
  );
  const present = new Set(rows.map((r) => r.name));
  const missing = REQUIRED_TABLES.filter((t) => !present.has(t));
  if (missing.length > 0) {
    console.error(`Database schema incomplete, missing tables: ${missing.join(', ')}. Load database/create.sql (or run \`make reset\`).`);
    process.exit(1);
  }

  for (const [table, column, definition] of COLUMN_MIGRATIONS) {
    const found = await db.query(
      'SELECT 1 FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?',
      [table, column]
    );
    if (found.length === 0) {
      await db.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
      console.log(`Added column ${table}.${column}`);
    }
  }
}

module.exports = db;
module.exports.waitForDb = waitForDb;
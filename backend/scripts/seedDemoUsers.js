/**
 * Creates SuperTokens login accounts for seeded users from database/insert.sql
 * (rows whose auth_user_id starts with "seed-") and links them to the users table.
 * Idempotent: linked rows no longer match, and existing SuperTokens emails are reused.
 */

const supertokens = require('supertokens-node');
const EmailPassword = require('supertokens-node/recipe/emailpassword');
const db = require('../config/db');

const SEED_PREFIX = 'seed-';

async function seedDemoUsers() {
  const password = process.env.DEMO_USER_PASSWORD;
  if (!password) {
    console.error('❌ SEED_DEMO_USERS=true but DEMO_USER_PASSWORD is empty; skipping demo accounts');
    return;
  }

  const pending = await db.query(
    'SELECT user_id, email, role FROM users WHERE auth_user_id LIKE ?',
    [`${SEED_PREFIX}%`]
  );
  if (pending.length === 0) return;

  for (const user of pending) {
    let authUserId;
    const result = await EmailPassword.signUp('public', user.email, password);

    if (result.status === 'OK') {
      authUserId = result.user.id;
    } else if (result.status === 'EMAIL_ALREADY_EXISTS_ERROR') {
      const [existing] = await supertokens.listUsersByAccountInfo('public', { email: user.email });
      authUserId = existing?.id;
    }

    if (!authUserId) {
      console.error(`❌ Could not create demo login for ${user.email}: ${result.status}`);
      continue;
    }

    await db.query('UPDATE users SET auth_user_id = ? WHERE user_id = ?', [authUserId, user.user_id]);
    console.log(`👤 Demo login ready: ${user.email} (${user.role})`);
  }
}

module.exports = { seedDemoUsers };

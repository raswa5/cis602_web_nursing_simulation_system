/**
 * Create an application admin (SuperTokens login + users row).
 * Usage: ADMIN_PASSWORD=... node scripts/createAdmin.js --email you@cis602.edu --name "Full Name"
 * Normally run via `make admin`, which prompts for these; the password is passed via env, not argv.
 */

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const { initSuperTokens } = require('../config/supertokens');
const { createAccount, checkEmail } = require('../services/userAccounts');
const db = require('../config/db');

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

function fail(message) {
  console.error(`${message}`);
  process.exit(1);
}

async function main() {
  const email = (arg('email') || '').trim().toLowerCase();
  const name = (arg('name') || '').trim();
  const password = process.env.ADMIN_PASSWORD || '';

  const emailError = checkEmail(email);
  if (emailError) fail(`Invalid email address: ${emailError}`);
  if (!name) fail('Name is required');
  // Mirrors SuperTokens' default sign-in password rules.
  if (password.length < 8 || !/[a-z]/i.test(password) || !/\d/.test(password)) {
    fail('Password must be at least 8 characters and contain a letter and a number');
  }

  initSuperTokens();

  const existing = await db.query('SELECT user_id FROM users WHERE email = ?', [email]);
  if (existing.length > 0) fail(`A user with ${email} already exists (${existing[0].user_id})`);

  const result = await createAccount({ name, email, role: 'admin', department: 'Nursing', password });
  if (result.status !== 'OK') fail(`SuperTokens rejected the sign-up: ${result.status}`);
  const userId = result.user.user_id;

  console.log(`Admin created: ${name} <${email}> (${userId}). You can now sign in on the website.`);
}

main()
  .catch((err) => fail(err.message))
  .finally(() => db.end(() => process.exit()));

/**
 * Create an application admin (SuperTokens login + users row).
 * Usage: node scripts/createAdmin.js [--email you@school.edu] [--name "Full Name"]
 * The password is always prompted (hidden) so it never lands in shell history.
 */

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const readline = require('readline');
const EmailPassword = require('supertokens-node/recipe/emailpassword');
const { initSuperTokens, generateUserId } = require('../config/supertokens');
const db = require('../config/db');

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

function ask(query, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      process.stdout.write(query);
      rl._writeToOutput = () => {};
    }
    rl.question(hidden ? '' : query, (answer) => {
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer.trim());
    });
  });
}

function fail(message) {
  console.error(`❌ ${message}`);
  process.exit(1);
}

async function main() {
  initSuperTokens();

  const email = (arg('email') || await ask('Admin email: ')).toLowerCase();
  const name = arg('name') || await ask('Full name: ');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('Invalid email address');
  if (!name) fail('Name is required');

  const password = await ask('Password (min 8 chars, letters and numbers): ', { hidden: true });
  // Mirrors SuperTokens' default sign-in password rules.
  if (password.length < 8 || !/[a-z]/i.test(password) || !/\d/.test(password)) {
    fail('Password must be at least 8 characters and contain a letter and a number');
  }
  if (password !== await ask('Confirm password: ', { hidden: true })) fail('Passwords do not match');

  const existing = await db.query('SELECT user_id FROM users WHERE email = ?', [email]);
  if (existing.length > 0) fail(`A user with ${email} already exists (${existing[0].user_id})`);

  const result = await EmailPassword.signUp('public', email, password);
  if (result.status !== 'OK') fail(`SuperTokens rejected the sign-up: ${result.status}`);

  const userId = generateUserId('admin');
  await db.query(
    'INSERT INTO users (user_id, auth_user_id, name, email, role, department) VALUES (?, ?, ?, ?, ?, ?)',
    [userId, result.user.id, name, email, 'admin', 'Nursing']
  );

  console.log(`✅ Admin created: ${name} <${email}> (${userId}). You can now sign in on the website.`);
}

main()
  .catch((err) => fail(err.message))
  .finally(() => db.end(() => process.exit()));

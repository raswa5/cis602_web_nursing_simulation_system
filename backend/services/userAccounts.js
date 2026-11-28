// Account creation shared by admin create, bulk upload and the create-admin script.

const crypto = require('crypto');
const supertokens = require('supertokens-node');
const EmailPassword = require('supertokens-node/recipe/emailpassword');
const Session = require('supertokens-node/recipe/session');
const db = require('../config/db');
const { sendEmail } = require('../config/email');
const { getTempPasswordEmailTemplate } = require('../config/emailTemplates');

const ROLE_PREFIX = { student: 'NUR', faculty: 'FAC', admin: 'ADM' };
const TEMP_PASSWORD_DAYS = Number(process.env.TEMP_PASSWORD_DAYS) || 7;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_LEN = 100;
const SEMESTERS = [1, 2, 3, 4];
const SECTIONS = [1, 2, 3, 4, 5, 6, 7, 8];
// Empty means any domain is allowed.
const ALLOWED_EMAIL_DOMAINS = (process.env.ALLOWED_EMAIL_DOMAINS || '')
  .split(',').map((d) => d.trim().toLowerCase()).filter(Boolean);

// Returns an error message, or null when the email is acceptable.
function checkEmail(email) {
  if (!EMAIL_RE.test(email) || email.length > MAX_LEN) return 'a valid email is required';
  const domain = email.split('@').pop();
  if (ALLOWED_EMAIL_DOMAINS.length && !ALLOWED_EMAIL_DOMAINS.includes(domain)) {
    return `email must end with @${ALLOWED_EMAIL_DOMAINS.join(' or @')}`;
  }
  return null;
}

// Returns null for empty input, the semester number when valid, or undefined when invalid.
function parseSemester(value) {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  return SEMESTERS.includes(n) ? n : undefined;
}

// Same rules as parseSemester, for the 1-8 section within a semester.
function parseSection(value) {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  return SECTIONS.includes(n) ? n : undefined;
}

// users.user_id is CHAR(8): 3-letter role prefix + 5 random digits.
function randomUserId(role) {
  return `${ROLE_PREFIX[role]}${crypto.randomInt(0, 100000).toString().padStart(5, '0')}`;
}

// The suffix satisfies SuperTokens' letter-plus-digit password rule.
function generateTempPassword() {
  return `${crypto.randomBytes(9).toString('base64url')}a1`;
}

function normalizeUser(input, allowedRoles) {
  const str = (v) => (typeof v === 'string' ? v.trim() : '');
  const name = str(input?.name);
  const email = str(input?.email).toLowerCase();
  const role = str(input?.role).toLowerCase();
  const department = str(input?.department) || 'Nursing';

  if (!name || name.length > MAX_LEN) return { error: `name is required (max ${MAX_LEN} characters)` };
  const emailError = checkEmail(email);
  if (emailError) return { error: emailError };
  if (!allowedRoles.includes(role)) return { error: `role must be one of: ${allowedRoles.join(', ')}` };
  if (department.length > MAX_LEN) return { error: `department is limited to ${MAX_LEN} characters` };

  const semester = parseSemester(input?.semester);
  if (semester === undefined) return { error: `semester must be one of: ${SEMESTERS.join(', ')}` };

  const section = parseSection(input?.section);
  if (section === undefined) return { error: `section must be one of: ${SECTIONS.join(', ')}` };

  const isStudent = role === 'student';
  return {
    user: {
      name, email, role, department,
      semester: isStudent ? semester : null,
      section: isStudent ? section : null
    }
  };
}

async function insertUserRow({ authUserId, name, email, role, department, semester = null, section = null, tempPasswordExpiresAt = null }) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const userId = randomUserId(role);
    try {
      await db.query(
        `INSERT INTO users (user_id, auth_user_id, name, email, role, department, semester, section, must_change_password, temp_password_expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, authUserId, name, email, role, department, semester, section, Boolean(tempPasswordExpiresAt), tempPasswordExpiresAt]
      );
      return userId;
    } catch (err) {
      // Retry only a user_id collision; a duplicate email or auth_user_id is a real conflict.
      if (err.code === 'ER_DUP_ENTRY' && /PRIMARY/.test(err.message)) continue;
      throw err;
    }
  }
  throw new Error('Could not allocate a unique user_id');
}

// Removes the login again if the users row cannot be written.
async function createAccount({ name, email, role, department, semester = null, section = null, password, tempPasswordExpiresAt = null }) {
  const signUp = await EmailPassword.signUp('public', email, password);
  if (signUp.status !== 'OK') return { status: 'EMAIL_EXISTS' };

  try {
    const userId = await insertUserRow({
      authUserId: signUp.user.id, name, email, role, department, semester, section, tempPasswordExpiresAt
    });
    return { status: 'OK', user: { user_id: userId, name, email, role, department, semester, section } };
  } catch (err) {
    await supertokens.deleteUser(signUp.user.id).catch((e) =>
      console.error('Failed to remove orphaned SuperTokens user:', e.message)
    );
    throw err;
  }
}

function tempPasswordExpiry() {
  return new Date(Date.now() + TEMP_PASSWORD_DAYS * 24 * 60 * 60 * 1000);
}

async function sendTempPasswordEmail({ name, email, role, tempPassword, expiresAt }) {
  const template = getTempPasswordEmailTemplate({ name, email, role, tempPassword, expiresAt });
  const result = await sendEmail({ to: email, subject: template.subject, html: template.html });
  return result.success;
}

// Returned only when the email fails, so an admin can pass it on.
async function createUserWithTempPassword(user) {
  const tempPassword = generateTempPassword();
  const expiresAt = tempPasswordExpiry();
  const result = await createAccount({ ...user, password: tempPassword, tempPasswordExpiresAt: expiresAt });
  if (result.status !== 'OK') return result;

  const emailSent = await sendTempPasswordEmail({ ...user, tempPassword, expiresAt });
  return { ...result, emailSent, ...(emailSent ? {} : { tempPassword }) };
}

async function resetToTempPassword(userRow) {
  const tempPassword = generateTempPassword();
  const expiresAt = tempPasswordExpiry();

  let authUserId = userRow.auth_user_id;
  const update = await EmailPassword.updateEmailOrPassword({
    recipeUserId: supertokens.convertToRecipeUserId(authUserId),
    password: tempPassword
  });
  if (update.status === 'UNKNOWN_USER_ID_ERROR') {
    // Placeholder accounts (no sign-in yet) get a sign-in created here.
    const signUp = await EmailPassword.signUp('public', userRow.email, tempPassword);
    if (signUp.status !== 'OK') throw new Error(`Could not create sign-in: ${signUp.status}`);
    authUserId = signUp.user.id;
  } else if (update.status !== 'OK') {
    throw new Error(`Password reset failed: ${update.status}`);
  }

  // Log out any device still holding the old password's session.
  await Session.revokeAllSessionsForUser(authUserId);

  await db.query(
    'UPDATE users SET auth_user_id = ?, must_change_password = TRUE, temp_password_expires_at = ? WHERE user_id = ?',
    [authUserId, expiresAt, userRow.user_id]
  );

  const emailSent = await sendTempPasswordEmail({ ...userRow, tempPassword, expiresAt });
  return { emailSent, ...(emailSent ? {} : { tempPassword }) };
}

module.exports = {
  checkEmail,
  normalizeUser,
  parseSemester,
  insertUserRow,
  createAccount,
  createUserWithTempPassword,
  resetToTempPassword
};

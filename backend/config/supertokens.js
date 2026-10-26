/**
 * Maverick Nursing Center - SuperTokens Configuration
 * Initializes SuperTokens (EmailPassword + Session recipes) and syncs
 * newly created identities into the local `users` table.
 */

const supertokens = require('supertokens-node');
const Session = require('supertokens-node/recipe/session');
const EmailPassword = require('supertokens-node/recipe/emailpassword');
const db = require('./db');
const { sendEmail } = require('./email');
const { getWelcomeEmailTemplate } = require('./emailTemplates');

// Generate app-level user_id (e.g. NUR1234, FAC1234, ADM1234)
function generateUserId(role) {
  const timestamp = Date.now().toString().slice(-4);
  const prefix = role === 'student' ? 'NUR' : role === 'faculty' ? 'FAC' : 'ADM';
  return `${prefix}${timestamp}`;
}

function initSuperTokens() {
  const apiKey = process.env.SUPERTOKENS_API_KEY;
  if (!apiKey) {
    throw new Error('SUPERTOKENS_API_KEY must be set to match the SuperTokens Core API_KEYS value');
  }

  supertokens.init({
    framework: 'express',
    supertokens: {
      connectionURI: process.env.SUPERTOKENS_CONNECTION_URI || 'http://localhost:3567',
      apiKey,
    },
    appInfo: {
      appName: process.env.APP_NAME || 'Maverick Nursing Center',
      apiDomain: process.env.API_DOMAIN || 'http://localhost:4000',
      websiteDomain: process.env.WEBSITE_DOMAIN || 'http://localhost:3000',
      apiBasePath: '/auth',
      websiteBasePath: '/auth',
    },
    recipeList: [
      EmailPassword.init({
        signUpFeature: {
          formFields: [
            { id: 'name' },
            { id: 'role' },
            { id: 'department', optional: true },
          ],
        },
        override: {
          apis: (originalImplementation) => ({
            ...originalImplementation,
            signUpPOST: async function (input) {
              const getField = (id) =>
                input.formFields.find((f) => f.id === id)?.value;
              const role = getField('role') || 'student';
              const name = getField('name')?.trim() || '';

              if (!name) {
                return {
                  status: 'FIELD_ERROR',
                  formFields: [{ id: 'name', error: 'Name is required' }]
                };
              }
              if (role !== 'student') {
                return {
                  status: 'FIELD_ERROR',
                  formFields: [{
                    id: 'role',
                    error: 'Self-registration is only available for students'
                  }]
                };
              }

              const response = await originalImplementation.signUpPOST(input);

              // Create the corresponding app-level user row after SuperTokens
              // creates the identity, so every account has a local profile.
              if (response.status === 'OK') {
                const authUserId = response.user.id;
                const email = response.user.emails[0];
                const department = getField('department') || 'Nursing';
                const userId = generateUserId(role);

                await db.query(
                  'INSERT INTO users (user_id, auth_user_id, name, email, role, department) VALUES (?, ?, ?, ?, ?, ?)',
                  [userId, authUserId, name, email, role, department]
                );

                // Send welcome email; failure here should not block sign-up
                try {
                  const welcomeTemplate = getWelcomeEmailTemplate({
                    userName: name,
                    userEmail: email,
                    userRole: role
                  });

                  await sendEmail({
                    to: email,
                    subject: welcomeTemplate.subject,
                    html: welcomeTemplate.html
                  });
                } catch (emailError) {
                  console.error('❌ Failed to send welcome email:', emailError);
                }
              }

              return response;
            },
          }),
        },
      }),
      Session.init(),
    ],
  });
}

module.exports = { initSuperTokens, generateUserId };

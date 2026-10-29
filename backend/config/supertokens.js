// SuperTokens setup; sign-up also creates the matching local users row.

const supertokens = require('supertokens-node');
const Session = require('supertokens-node/recipe/session');
const EmailPassword = require('supertokens-node/recipe/emailpassword');
const db = require('./db');
const { sendEmail } = require('./email');
const { getWelcomeEmailTemplate } = require('./emailTemplates');
const { insertUserRow } = require('../services/userAccounts');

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
      appName: process.env.APP_NAME || 'Nursing_simulation_system',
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
            signInPOST: async function (input) {
              const getField = (id) =>
                input.formFields.find((f) => f.id === id)?.value;
              const email = String(getField('email') || '').trim().toLowerCase();
              const password = getField('password');

              const rows = await db.query(
                'SELECT must_change_password, temp_password_expires_at FROM users WHERE email = ? LIMIT 1',
                [email]
              );
              const row = rows[0];
              const expired = row?.must_change_password && row.temp_password_expires_at
                && new Date(row.temp_password_expires_at) < new Date();

              // Only reveal the expiry to someone who knows the temporary password.
              if (expired) {
                const check = await EmailPassword.verifyCredentials(input.tenantId, email, password, input.userContext);
                if (check.status === 'OK') {
                  return {
                    status: 'SIGN_IN_NOT_ALLOWED',
                    reason: 'Your temporary password has expired. Ask an administrator to send a new one.'
                  };
                }
              }

              return originalImplementation.signInPOST(input);
            },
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

              // Every SuperTokens identity needs a local profile row.
              if (response.status === 'OK') {
                const authUserId = response.user.id;
                const email = response.user.emails[0];
                const department = getField('department') || 'Nursing';

                try {
                  await insertUserRow({ authUserId, name, email, role, department });
                } catch (err) {
                  await supertokens.deleteUser(authUserId);
                  throw err;
                }

                // Best-effort: email failure must not block sign-up.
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

module.exports = { initSuperTokens };

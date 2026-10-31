// SuperTokens setup. Accounts are created only by administrators (see services/userAccounts.js).

const supertokens = require('supertokens-node');
const Session = require('supertokens-node/recipe/session');
const EmailPassword = require('supertokens-node/recipe/emailpassword');
const db = require('./db');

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
      appName: process.env.APP_NAME || 'Nursing Simulation System',
      apiDomain: process.env.API_DOMAIN || 'http://localhost:4000',
      websiteDomain: process.env.WEBSITE_DOMAIN || 'http://localhost:3000',
      apiBasePath: '/auth',
      websiteBasePath: '/auth',
    },
    recipeList: [
      EmailPassword.init({
        override: {
          apis: (originalImplementation) => ({
            ...originalImplementation,
            // Undefined APIs are not exposed: no self sign-up, no email lookup,
            // and password resets go through an administrator.
            signUpPOST: undefined,
            emailExistsGET: undefined,
            generatePasswordResetTokenPOST: undefined,
            passwordResetPOST: undefined,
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
          }),
        },
      }),
      Session.init(),
    ],
  });
}

module.exports = { initSuperTokens };

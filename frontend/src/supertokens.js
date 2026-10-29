import SuperTokens from 'supertokens-auth-react';
import EmailPassword from 'supertokens-auth-react/recipe/emailpassword';
import Session from 'supertokens-auth-react/recipe/session';

const apiDomain = process.env.REACT_APP_API_URL || 'http://localhost:4000';

SuperTokens.init({
  appInfo: {
    appName: 'Nursing Simulation System',
    apiDomain,
    websiteDomain: window.location.origin,
    apiBasePath: '/auth',
    websiteBasePath: '/auth'
  },
  recipeList: [
    EmailPassword.init(),
    Session.init({ tokenTransferMethod: 'header' })
  ]
});

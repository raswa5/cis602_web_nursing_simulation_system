// SuperTokens session verification and role-based authorization.

const { verifySession } = require('supertokens-node/recipe/session/framework/express');
const db = require('../config/db');

const ALLOWED_WITH_TEMP_PASSWORD = new Set([
  'GET /api/users/profile',
  'POST /api/users/change-password',
  'POST /api/users/logout'
]);

// Resolves the SuperTokens session to the local users row and sets req.user.
function authenticateUser(req, res, next) {
  verifySession()(req, res, async (err) => {
    if (err) {
      return next(err);
    }

    try {
      const authUserId = req.session.getUserId();

      let users = await db.query(
        'SELECT user_id, auth_user_id, name, email, role, department, must_change_password FROM users WHERE auth_user_id = ? LIMIT 1',
        [authUserId]
      );

      if (!users || users.length === 0) {
        return res.status(404).json({
          error: 'User not found',
          message: 'Please complete registration'
        });
      }

      req.user = { ...users[0], must_change_password: Boolean(users[0].must_change_password) };

      if (req.user.must_change_password
          && !ALLOWED_WITH_TEMP_PASSWORD.has(`${req.method} ${req.baseUrl}${req.path}`)) {
        return res.status(403).json({
          error: 'PASSWORD_CHANGE_REQUIRED',
          message: 'Change your temporary password to continue'
        });
      }

      next();

    } catch (error) {
      console.error('❌ Authentication error:', error);
      res.status(500).json({ error: 'Authentication failed' });
    }
  });
}

// Must be used after authenticateUser.
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ 
        error: 'Access denied',
        message: `This action requires ${allowedRoles.join(' or ')} role`
      });
    }

    next();
  };
}

module.exports = { 
  authenticateUser, 
  requireRole 
};
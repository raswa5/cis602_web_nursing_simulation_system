/**
 * Maverick Nursing Center - Authentication Middleware
 * Verifies SuperTokens sessions and extracts user information
 */

const { verifySession } = require('supertokens-node/recipe/session/framework/express');
const db = require('../config/db');

/**
 * Authenticate user from a SuperTokens session cookie
 * Looks up the local user by auth_user_id and attaches to req.user
 */
function authenticateUser(req, res, next) {
  verifySession()(req, res, async (err) => {
    if (err) {
      return next(err);
    }

    try {
      const authUserId = req.session.getUserId();

      // Look up user in database
      let users = await db.query(
        'SELECT user_id, auth_user_id, name, email, role, department FROM users WHERE auth_user_id = ? LIMIT 1',
        [authUserId]
      );

      if (!users || users.length === 0) {
        return res.status(404).json({
          error: 'User not found',
          message: 'Please complete registration'
        });
      }

      // Attach user info to request for use in routes
      req.user = users[0];

      next();

    } catch (error) {
      console.error('❌ Authentication error:', error);
      res.status(500).json({ error: 'Authentication failed' });
    }
  });
}

/**
 * Require specific role(s)
 * Use after authenticateUser middleware
 */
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
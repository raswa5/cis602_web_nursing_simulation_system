// Main server file for the nursing center application

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const supertokens = require('supertokens-node');
const { middleware: supertokensMiddleware, errorHandler: supertokensErrorHandler } = require('supertokens-node/framework/express');
const { initSuperTokens } = require('./config/supertokens');

// Initialize SuperTokens (EmailPassword + Session recipes) before anything else
initSuperTokens();

const app = express();
const PORT = process.env.PORT || 4000;

// ==================== MIDDLEWARE CONFIGURATION ====================
// These must be configured before routes to work properly

// Enable Cross-Origin Resource Sharing for frontend communication
app.use(cors({
  origin: process.env.CLIENT_ORIGIN || 'http://localhost:3000',
  allowedHeaders: ['content-type', ...supertokens.getAllCORSHeaders()],
  credentials: true
}));

// Mount SuperTokens auth routes (/auth/signup, /auth/signin, /auth/session/refresh, etc.)
app.use(supertokensMiddleware());

// Parse incoming JSON data from requests
app.use(express.json());

// Parse URL-encoded data from forms
app.use(express.urlencoded({ extended: true }));


// ==================== API ROUTES ====================
// Import and register all route handlers

app.use('/api/users', require('./routes/users'));           // User management
app.use('/api/rooms', require('./routes/rooms'));           // Room management
app.use('/api/enrollments', require('./routes/enrollments')); // Student enrollments

// Session and feedback routes
const sessionsRouter = require('./routes/sessions');
const sessionTemplatesRouter = require('./routes/sessionTemplates');
const sessionDetailsRouter = require('./routes/sessionDetails');
const feedbackRouter = require('./routes/feedback');

app.use('/api/feedback', feedbackRouter);
app.use('/api/sessions', sessionsRouter); // Legacy - will be replaced
app.use('/api/session-templates', sessionTemplatesRouter); // Session templates (from sessions table)
app.use('/api/session-details', sessionDetailsRouter); // Scheduled session instances


// ==================== DATABASE CONNECTION ====================
// Initialize MySQL connection (handled in config/db.js)
require('./config/db');

// ==================== EMAIL SERVICE ====================
// Initialize and verify email service
const { verifyEmailConfig } = require('./config/email');
verifyEmailConfig();

// ==================== ROOT ENDPOINT ====================
// Health check and API information
app.get('/', (req, res) => {
  res.json({ 
    name: 'Maverick Nursing Center API',
    description: 'Healthcare Simulation Scheduling Platform',
    status: 'running',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// ==================== ERROR HANDLING ====================
// SuperTokens error handler must come after all routes, before other error handlers
app.use(supertokensErrorHandler());

// Catch-all for undefined routes
app.use((req, res) => {
  res.status(404).json({ 
    error: 'Route not found',
    path: req.originalUrl 
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('❌ Server error:', err);
  res.status(500).json({ 
    error: 'Internal server error',
    message: err.message 
  });
});

// ==================== START SERVER ====================
app.listen(PORT, () => {
  console.log('✨ Maverick Nursing Center - Backend Server');
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log('━'.repeat(50));
});
const path = require('path');
// backend/.env wins; the repo-root .env (shared with docker compose) fills any gaps.
require('dotenv').config();
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const supertokens = require('supertokens-node');
const { middleware: supertokensMiddleware, errorHandler: supertokensErrorHandler } = require('supertokens-node/framework/express');
const { initSuperTokens } = require('./config/supertokens');

const isProduction = process.env.NODE_ENV === 'production';

const requiredEnv = ['DB_PASSWORD', 'SUPERTOKENS_API_KEY'];
if (isProduction) requiredEnv.push('API_DOMAIN', 'WEBSITE_DOMAIN', 'CLIENT_ORIGIN');
const missingEnv = requiredEnv.filter((k) => !process.env[k]);
if (missingEnv.length > 0) {
  console.error(`❌ Missing required environment variables: ${missingEnv.join(', ')} (see .env.example)`);
  process.exit(1);
}

// Must run before any supertokens-node middleware or API call.
initSuperTokens();

const app = express();
const PORT = process.env.PORT || 4000;

app.use(helmet());

app.use(cors({
  origin: process.env.CLIENT_ORIGIN || 'http://localhost:3000',
  allowedHeaders: ['content-type', ...supertokens.getAllCORSHeaders()],
  credentials: true
}));

// Serves /auth/* (signup, signin, session refresh); must precede the routes below.
app.use(supertokensMiddleware());

// Raised from the 100kb default to fit bulk user uploads (up to 500 users).
app.use(express.json({ limit: '1mb' }));

app.use(express.urlencoded({ extended: true }));


app.use('/api/users', require('./routes/users'));
app.use('/api/rooms', require('./routes/rooms'));
app.use('/api/enrollments', require('./routes/enrollments'));

const sessionsRouter = require('./routes/sessions');
const sessionTemplatesRouter = require('./routes/sessionTemplates');
const sessionDetailsRouter = require('./routes/sessionDetails');
const feedbackRouter = require('./routes/feedback');

app.use('/api/feedback', feedbackRouter);
app.use('/api/sessions', sessionsRouter);
app.use('/api/session-templates', sessionTemplatesRouter); // templates (sessions table)
app.use('/api/session-details', sessionDetailsRouter); // scheduled instances (session_details table)


const db = require('./config/db');
const { waitForDb } = db;
const { seedDemoUsers } = require('./scripts/seedDemoUsers');

// getUserCount needs a reachable core AND a valid API key, so it checks both.
async function waitForSuperTokens({ retries = 30, delayMs = 2000 } = {}) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await supertokens.getUserCount();
      console.log('✅ SuperTokens core reachable');
      return;
    } catch (err) {
      if (attempt === retries || /not compatible/i.test(err.message)) {
        console.error(`❌ SuperTokens unavailable at ${process.env.SUPERTOKENS_CONNECTION_URI}: ${err.message}`);
        console.error('   Check that the core is running and SUPERTOKENS_API_KEY matches its API_KEYS.');
        process.exit(1);
      }
      console.log(`⏳ Waiting for SuperTokens (${attempt}/${retries})`);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

const { verifyEmailConfig } = require('./config/email');
verifyEmailConfig();

app.get('/', (req, res) => {
  res.json({ 
    name: 'Nursing_simulation_system API',
    description: 'Healthcare Simulation Scheduling Platform',
    status: 'running',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// Readiness probe used by the Docker healthcheck and monitoring.
app.get('/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    await supertokens.getUserCount();
    res.json({ status: 'ok' });
  } catch {
    res.status(503).json({ status: 'unavailable' });
  }
});

// SuperTokens error handler must come after all routes and before other error handlers.
app.use(supertokensErrorHandler());

app.use((req, res) => {
  res.status(404).json({ 
    error: 'Route not found',
    path: req.originalUrl 
  });
});

app.use((err, req, res, next) => {
  console.error('❌ Server error:', err);
  res.status(500).json({ 
    error: 'Internal server error',
    ...(isProduction ? {} : { message: err.message })
  });
});

async function start() {
  await waitForDb();
  await waitForSuperTokens();

  if (process.env.SEED_DEMO_USERS === 'true') {
    try {
      await seedDemoUsers();
    } catch (err) {
      console.error('❌ Demo user seeding failed:', err.message);
    }
  }

  app.listen(PORT, () => {
    console.log('✨ Nursing_simulation_system - Backend Server');
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log('━'.repeat(50));
  });
}

start();
const express = require('express');
const cors = require('cors')
const cookieParser = require('cookie-parser')
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose')
require('dotenv').config();
const { loadPublicKey } = require('./services/authServices')
const http = require('http');

const userAuthRouter = require('./routes/userAuthRoutes')
const userRouter = require('./routes/userRoutes')
const externalToolsRouter = require('./routes/externalToolRoutes.js')
const { logRequest } = require('./services/logger')

const USE_KEYCLOAK = process.env.USE_KEYCLOAK === 'true';
const ENABLE_CORS = process.env.ENABLE_CORS === 'true';

//const allowedOrigins = process.env.CORS_ALLOWED_ORIGINS ? JSON.parse(process.env.CORS_ALLOWED_ORIGINS) : ['*'];

const app = express();
const PORT = process.env.APPLICATION_PORT || 8086;
const MONGO_DB_HOST = process.env.MONGO_DB_HOST
const MONGO_DB_PORT = process.env.MONGO_DB_PORT
const MONGO_DB_NAME = process.env.MONGO_DB_NAME
const MONGO_URI = `mongodb://${MONGO_DB_HOST}:${MONGO_DB_PORT}/${MONGO_DB_NAME}?replicaSet=rs0&directConnection=true`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));



if (ENABLE_CORS && !process.env.CORS_ALLOWED_ORIGINS) {
  throw new Error('CORS_ALLOWED_ORIGINS required when ENABLE_CORS is true');
}
app.set('trust proxy', true)
let allowedOrigins = [];
if (ENABLE_CORS) {
  allowedOrigins = JSON.parse(process.env.CORS_ALLOWED_ORIGINS);
  const enableCors = {
    cors: {
      origin: allowedOrigins,
      credentials: true
    }
  }
  app.use(cors({
    origin: function (origin, callback) {
      //console.log(origin)
      if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        callback(null, true);
      } else {
        console.log(origin)
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true
  }));
}


app.use((req, res, next) => {
  const ip = req.ip ||
    req.headers['x-forwarded-for'] ||
    req.connection.remoteAddress;
  //nice way to not litter your logs from the poller :P
  if (!req.path.includes('unviewed')) {
    const logMessage = `[${new Date().toISOString()}] - ${req.method} ${req.path} - IP: ${ip}`;
    console.log(logMessage);
    logRequest(logMessage);
  }
  next();
});


app.use(cookieParser())
app.use(express.json())
const apiRouter = express.Router();
// app.use((req, res, next) => {
//   console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
//   next();
// });
apiRouter.use('/auth', userAuthRouter);
apiRouter.use('/users', userRouter);
apiRouter.use('/external-tools', externalToolsRouter)
//Set to public, don't forget to swap it back

// Mount API router with /api/v1 prefix
app.use('/api/v1', apiRouter);




app.use(function (req, res, next) {
  res.status(404)
  res.send('404: Not Found')
});


// Start server
async function start() {
  if (USE_KEYCLOAK) {
    await loadPublicKey();
  }
  const server = http.createServer(app);
  //WS was tested but decided against. saving code in case we need it later.
  // setupWebSocket(server);
  server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    //taskPoller.start(process.env.TASK_STATUS_POLL_INTERVAL || 5000);
    //console.log(`Task poller started with interval ${process.env.TASK_STATUS_POLL_INTERVAL || 5000}ms`);
  });
}

//console.log('Connecting to:', MONGO_URI);

async function connectMongo() {
  for (let attempt = 1; ; attempt++) {
    try {
      await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
      console.log('MongoDB connected');
      return;
    } catch (err) {
      const delay = Math.min(1000 * 2 ** (attempt - 1), 30000);
      console.warn(`[mongo] attempt ${attempt} failed (${err.message}); retrying in ${delay}ms`);
      await sleep(delay);
    }
  }
}
connectMongo().then(start);

process.on('unhandledRejection', (err) => {
  console.error('[backend] unhandled rejection:', err);
});

async function shutdown(signal) {
  console.log(`${signal} received, shutting down...`);
  try {
    await closePostgres();
    await mongoose.connection.close();
  } finally {
    process.exit(0);
  }
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

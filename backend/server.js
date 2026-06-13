require('dotenv').config();
const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');
const mongoose = require('mongoose');

// Route handlers
const sessionRoutes = require('./routes/session');
const webhookRoutes = require('./routes/webhook');
const authRoutes = require('./routes/auth');
const { router: auditRoutes } = require('./routes/audit');
const Session = require('./models/Session');

const app = express();
const PORT = process.env.PORT || 3001;

// 1. CORS Configuration
const allowedOrigin = process.env.FRONTEND_URL || '*';
app.use(cors({
  origin: allowedOrigin,
  credentials: true
}));

// 2. Request body parsing
app.use(express.json());

// 3. Mount Routes
app.use('/auth', authRoutes);
app.use('/api/session', sessionRoutes);
app.use('/api/audit', auditRoutes);
app.use('/webhook', webhookRoutes);

// Root route for server verification
app.get('/', (req, res) => {
  res.json({ status: "running", service: "SafeQR POS Backend API" });
});

// 4. Set up HTTP server
const server = http.createServer(app);

// 5. WebSocket Server Setup
const wss = new WebSocket.Server({ server });

wss.on('connection', (ws, req) => {
  console.log(`[WEBSOCKET] Mobile client connected from ${req.socket.remoteAddress}`);
  
  ws.send(JSON.stringify({ type: "CONNECTION_ACK", message: "Connected to SafeQR Live Broadcast Stream" }));

  ws.on('close', () => {
    console.log('[WEBSOCKET] Mobile client disconnected');
  });

  ws.on('error', (error) => {
    console.error('[WEBSOCKET ERROR]', error.message);
  });
});

const broadcast = (data) => {
  const messageString = JSON.stringify(data);
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(messageString);
    }
  });
};

app.set('broadcast', broadcast);

// 6. Cryptographic Genesis Audit Block Setup
async function initializeGenesisBlock() {
  try {
    const genesisExists = await Session.findOne({ sessionId: 'GENESIS' });
    if (!genesisExists) {
      console.log("[AUDIT INIT] Genesis audit block not found. Creating anchor...");
      
      const genesisSession = new Session({
        sessionId: 'GENESIS',
        merchantId: 'GENESIS',
        expectedAmount: 0.00,
        currency: 'INR',
        status: 'VERIFIED',
        txnId: 'GENESIS_ANCHOR',
        expiresAt: new Date(2099, 11, 31), // far future
        createdAt: new Date(2026, 0, 1),   // past date anchor
        prevHash: '0000000000000000000000000000000000000000000000000000000000000000',
        auditHash: '0000000000000000000000000000000000000000000000000000000000000000'
      });

      // Recalculate signature hex using the block formula: sessionId + status + amount + prevHash
      const crypto = require('crypto');
      const data = 'GENESISVERIFIED0.000000000000000000000000000000000000000000000000000000000000000000';
      genesisSession.auditHash = crypto.createHash('sha256').update(data).digest('hex');

      await genesisSession.save();
      console.log(`[AUDIT INIT] Genesis audit block established. Root Hash: ${genesisSession.auditHash}`);
    } else {
      console.log(`[AUDIT INIT] Genesis audit block verified. Root Hash: ${genesisExists.auditHash}`);
    }
  } catch (error) {
    console.error("[AUDIT INIT ERROR] Failed to initialize Genesis block:", error.message);
  }
}

// 7. Connect to MongoDB (with Auto In-Memory Fallback)
async function connectDatabase() {
  const uri = process.env.MONGODB_URI;

  if (uri) {
    console.log("[DB] Attempting connection to MONGODB_URI...");
    try {
      await mongoose.connect(uri);
      console.log("[DB] Connected to external MongoDB.");
      await initializeGenesisBlock();
    } catch (err) {
      console.error("[DB ERROR] Failed to connect to MONGODB_URI:", err.message);
      process.exit(1);
    }
  } else {
    console.log("[DB] No MONGODB_URI provided. Starting in-memory database fallback...");
    try {
      const { MongoMemoryServer } = require('mongodb-memory-server');
      const mongoServer = await MongoMemoryServer.create();
      const inMemoryUri = mongoServer.getUri();
      
      console.log(`[DB] In-Memory MongoDB Server running at: ${inMemoryUri}`);
      await mongoose.connect(inMemoryUri);
      console.log("[DB] Connected to In-Memory MongoDB.");
      await initializeGenesisBlock();
    } catch (err) {
      console.error("[DB ERROR] Failed to start in-memory MongoDB server:", err.message);
      process.exit(1);
    }
  }
}

// Start Server
connectDatabase().then(() => {
  server.listen(PORT, () => {
    console.log(`========================================================`);
    console.log(` SAFEQR POS SERVER ACTIVE: http://localhost:${PORT}`);
    console.log(` WEBSOCKET ACTIVE        : ws://localhost:${PORT}`);
    console.log(`========================================================`);
  });
}).catch(err => {
  console.error("[SERVER FAILED] Could not start Express server:", err.message);
});

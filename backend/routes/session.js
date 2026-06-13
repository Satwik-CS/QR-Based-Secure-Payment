const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const Session = require('../models/Session');
const { generateQrPayload } = require('../utils/sessionUtils');
const { verifyJWT } = require('../middleware/auth');
const { computeChainForSession } = require('./audit');
const rateLimit = require('express-rate-limit');

// WebSocket broadcast helper
function broadcastSessionUpdate(req, sessionId, status, amount, txnId = null) {
  const broadcast = req.app.get('broadcast');
  if (broadcast) {
    console.log(`[WS BROADCAST] Broadcasting update for ${sessionId}: ${status}`);
    broadcast({
      type: "SESSION_UPDATE",
      sessionId,
      status,
      amount,
      txnId
    });
  }
}

/**
 * Device Fingerprint Rate Limiter
 * Tracks (merchantId + deviceId + IP) triplet
 * Max 5 session creations per minute
 */
const fingerprintRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 5, // 5 requests
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const merchantId = req.merchant ? req.merchant.merchantId : 'unknown-merchant';
    const deviceId = req.headers['x-device-id'] || 'unknown-device';
    const ip = req.ip;
    // Triplet composite key
    return `${merchantId}:${deviceId}:${ip}`;
  },
  message: {
    error: "Fingerprint limit exceeded: Max 5 QR codes per minute per device."
  }
});

/**
 * POST /api/session/create
 * Authenticated via JWT. Creates a signed payment session.
 * Query Parameter: ?demo=true -> Sets expiry to 30 seconds
 */
router.post('/create', verifyJWT, fingerprintRateLimiter, async (req, res) => {
  try {
    const { amount, currency } = req.body;
    const merchantId = req.merchant.merchantId;

    if (!amount) {
      return res.status(400).json({ error: "Missing required field: amount." });
    }

    const numericAmount = parseFloat(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ error: "Invalid amount. Must be a positive number." });
    }

    const merchantUPI = process.env.MERCHANT_UPI || "merchant@upi";
    const merchantName = process.env.MERCHANT_NAME || "Test Shop";
    const serverSecret = process.env.SERVER_SECRET;

    if (!serverSecret) {
      return res.status(500).json({ error: "Server secret configuration missing." });
    }

    const sessionId = uuidv4();
    
    // Demo Mode sets expiry to 30s instead of 5m
    const isDemo = req.query.demo === 'true' || req.body.demo === true;
    const expiryDurationMs = isDemo ? 30 * 1000 : 5 * 60 * 1000;
    const expiresAt = new Date(Date.now() + expiryDurationMs);

    const qrPayload = generateQrPayload({
      merchantUPI,
      merchantName,
      sessionId,
      amount: numericAmount,
      merchantId,
      secret: serverSecret
    });

    const session = new Session({
      sessionId,
      merchantId,
      expectedAmount: numericAmount,
      currency: currency || "INR",
      status: "PENDING",
      expiresAt
    });

    // Compute cryptographic block details for the audit chain before saving
    const { auditHash, prevHash } = await computeChainForSession(session);
    session.auditHash = auditHash;
    session.prevHash = prevHash;

    await session.save();

    console.log(`[SESSION COMPLETED] Session created: ${sessionId}, Chain Link: ${auditHash.slice(0, 8)}...`);

    res.status(201).json({
      sessionId,
      qrPayload,
      expiresAt: expiresAt.toISOString()
    });

  } catch (error) {
    console.error("[API ERROR] Error in /session/create:", error.message);
    res.status(500).json({ error: "Internal server error." });
  }
});

/**
 * GET /api/session/:sessionId/status
 * Authenticated via JWT. Fetches status. Automatically processes lazy expiry.
 */
router.get('/:sessionId/status', verifyJWT, async (req, res) => {
  try {
    const { sessionId } = req.params;
    const session = await Session.findOne({ sessionId });

    if (!session) {
      return res.status(404).json({ error: "Session not found." });
    }

    // Lazy check: If pending and past expiresAt, update to EXPIRED
    if (session.status === "PENDING" && new Date() > session.expiresAt) {
      session.status = "EXPIRED";
      
      // Update block hash chain since status changed
      const { auditHash, prevHash } = await computeChainForSession(session);
      session.auditHash = auditHash;
      session.prevHash = prevHash;
      
      await session.save();
      console.log(`[SESSION EXPIRED] Session ${sessionId} expired (lazy check).`);
      
      broadcastSessionUpdate(req, session.sessionId, "EXPIRED", session.expectedAmount);
    }

    res.json({
      sessionId: session.sessionId,
      status: session.status,
      amount: session.expectedAmount,
      txnId: session.txnId,
      expiresAt: session.expiresAt
    });

  } catch (error) {
    console.error(`[API ERROR] Error fetching session status:`, error.message);
    res.status(500).json({ error: "Internal server error." });
  }
});

/**
 * GET /api/sessions/recent/:merchantId
 * Authenticated via JWT. Retrieves last 10 records for a merchant.
 */
router.get('/recent/:merchantId', verifyJWT, async (req, res) => {
  try {
    const { merchantId } = req.params;

    // Check recent pending sessions for expiry
    const expiredPendingSessions = await Session.find({
      merchantId,
      status: "PENDING",
      expiresAt: { $lt: new Date() }
    });

    for (const s of expiredPendingSessions) {
      s.status = "EXPIRED";
      const { auditHash, prevHash } = await computeChainForSession(s);
      s.auditHash = auditHash;
      s.prevHash = prevHash;
      await s.save();
      broadcastSessionUpdate(req, s.sessionId, "EXPIRED", s.expectedAmount);
    }

    const sessions = await Session.find({ merchantId })
      .sort({ createdAt: -1 })
      .limit(10)
      .select('sessionId status expectedAmount txnId createdAt');

    res.json(sessions);

  } catch (error) {
    console.error(`[API ERROR] Error fetching recent sessions:`, error.message);
    res.status(500).json({ error: "Internal server error." });
  }
});

module.exports = router;

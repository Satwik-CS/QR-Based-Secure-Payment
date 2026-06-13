const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const Session = require('../models/Session');
const { computeChainForSession } = require('./audit');

// WebSocket broadcast helper
function broadcastSessionUpdate(req, sessionId, status, amount, txnId = null) {
  const broadcast = req.app.get('broadcast');
  if (broadcast) {
    console.log(`[WS BROADCAST] Broadcasting update for ${sessionId}: status=${status}, amount=${amount}`);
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
 * Verifies Razorpay Webhook Signatures.
 * Signature header: X-Razorpay-Signature
 * Signed using: RAZORPAY_WEBHOOK_SECRET
 */
function verifyRazorpaySignature(req, res, next) {
  const signature = req.headers['x-razorpay-signature'];
  if (!signature) {
    console.warn("[SECURITY WARNING] Razorpay webhook received without X-Razorpay-Signature header.");
    return res.status(400).json({ error: "Missing signature" }); // standard rejection but keep moving
  }

  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) {
    console.error("[SERVER ERROR] RAZORPAY_WEBHOOK_SECRET not configured.");
    return res.status(500).json({ error: "Server secret configuration error" });
  }

  const payload = JSON.stringify(req.body);
  const expectedSignature = crypto
    .createHmac('sha256', webhookSecret)
    .update(payload)
    .digest('hex');

  try {
    const signatureBuffer = Buffer.from(signature, 'hex');
    const expectedBuffer = Buffer.from(expectedSignature, 'hex');

    if (signatureBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(signatureBuffer, expectedBuffer)) {
      console.warn("[SECURITY ALERT] Razorpay signature validation mismatch.");
      return res.status(401).json({ error: "Invalid signature mismatch" });
    }
  } catch (error) {
    console.error("[SECURITY ERROR] Error comparing Razorpay signatures:", error.message);
    return res.status(400).json({ error: "Invalid signature format" });
  }

  next();
}

/**
 * Core processor for Razorpay Webhook Payload.
 * Expects payment.captured event payload.
 */
async function processRazorpayWebhook(req, res, eventBody) {
  try {
    const { event, payload } = eventBody;
    
    // Check if event is payment.captured
    if (event !== 'payment.captured') {
      console.log(`[WEBHOOK INFO] Ignored event type: "${event}". Only processing "payment.captured"`);
      return res.status(200).json({ message: "Event ignored" });
    }

    const payment = payload && payload.payment ? payload.payment.entity : null;
    if (!payment) {
      console.warn("[WEBHOOK ERROR] Missing payment entity in webhook payload.");
      return res.status(200).json({ error: "Invalid payload structure" });
    }

    const txnId = payment.id; // Razorpay payment ID (e.g. pay_xxxx)
    const amountInPaise = payment.amount; // Razorpay values are in paise (e.g. 10000 paise = 100 INR)
    const webhookAmount = amountInPaise / 100; // convert to standard INR
    const description = payment.description; // Contains our UPI 'tn' note (e.g. "SID-{sessionId}")
    const status = payment.status;

    if (!description) {
      console.warn(`[WEBHOOK ERROR] Razorpay transaction ${txnId} missing description/note field.`);
      return res.status(200).json({ error: "Missing UPI note description" });
    }

    // Extract Session ID from description
    const match = description.match(/^SID-(.+)$/);
    if (!match) {
      console.warn(`[WEBHOOK ERROR] Description "${description}" does not match expected SID- prefix.`);
      return res.status(200).json({ error: "Invalid description format" });
    }
    const sessionId = match[1];

    // Find the session in MongoDB
    const session = await Session.findOne({ sessionId });
    if (!session) {
      console.warn(`[WEBHOOK ERROR] Session ID "${sessionId}" not found in database.`);
      return res.status(200).json({ error: "Session not found" });
    }

    // 1. Replay Attack Prevention
    if (session.status === "VERIFIED") {
      console.warn(`[REPLAY ATTACK PREVENTED] Transaction already verified for Session: ${sessionId}.`);
      return res.status(200).json({ error: "Session already verified" });
    }

    // 2. State Check
    if (session.status !== "PENDING") {
      console.warn(`[WEBHOOK REJECTED] Webhook for session ${sessionId} is in status ${session.status}, not PENDING.`);
      return res.status(200).json({ error: `Session status is ${session.status}` });
    }

    // 3. Expiry Check
    if (new Date() > session.expiresAt) {
      console.warn(`[WEBHOOK REJECTED] Session ${sessionId} expired at ${session.expiresAt}.`);
      session.status = "EXPIRED";
      
      const { auditHash, prevHash } = await computeChainForSession(session);
      session.auditHash = auditHash;
      session.prevHash = prevHash;
      
      await session.save();
      broadcastSessionUpdate(req, sessionId, "EXPIRED", session.expectedAmount);
      return res.status(200).json({ error: "Session expired" });
    }

    // 4. Capture Status check (Must be captured)
    if (status !== 'captured') {
      console.warn(`[WEBHOOK REJECTED] Webhook transaction status is not captured: "${status}"`);
      session.status = "FAKE";
      
      const { auditHash, prevHash } = await computeChainForSession(session);
      session.auditHash = auditHash;
      session.prevHash = prevHash;
      
      await session.save();
      broadcastSessionUpdate(req, sessionId, "FAKE", session.expectedAmount);
      return res.status(200).json({ error: "Payment failed to capture" });
    }

    // 5. Amount Reconciliation (0.01 INR decimal tolerance)
    const expectedAmount = session.expectedAmount;
    const isAmountValid = Math.abs(webhookAmount - expectedAmount) <= 0.01;

    if (!isAmountValid) {
      console.warn(`[AMOUNT MISMATCH] Session ${sessionId}: Received ${webhookAmount} INR, expected ${expectedAmount} INR.`);
      session.status = "AMOUNT_MISMATCH";
      session.txnId = txnId;
      
      const { auditHash, prevHash } = await computeChainForSession(session);
      session.auditHash = auditHash;
      session.prevHash = prevHash;
      
      await session.save();
      broadcastSessionUpdate(req, sessionId, "AMOUNT_MISMATCH", expectedAmount, txnId);
      return res.status(200).json({ error: "Amount mismatch" });
    }

    // Integrity checks passed. Authorize payment.
    session.status = "VERIFIED";
    session.txnId = txnId;

    // Cryptographic Ledger update
    const { auditHash, prevHash } = await computeChainForSession(session);
    session.auditHash = auditHash;
    session.prevHash = prevHash;

    await session.save();

    console.log(`[PAYMENT CAPTURED] Razorpay payment ${txnId} verified for session ${sessionId}. Chain hash: ${auditHash.slice(0, 8)}`);
    broadcastSessionUpdate(req, sessionId, "VERIFIED", expectedAmount, txnId);

    return res.status(200).json({ status: "success", message: "Payment verified successfully" });

  } catch (error) {
    console.error("[WEBHOOK EXCEPTION] Error processing Razorpay webhook:", error.message);
    return res.status(200).json({ error: "Internal server error" });
  }
}

/**
 * POST /webhook/bank
 * Real Razorpay Webhook. Requires X-Razorpay-Signature verification.
 */
router.post('/bank', verifyRazorpaySignature, async (req, res) => {
  return await processRazorpayWebhook(req, res, req.body);
});

/**
 * POST /webhook/test-fire
 * Simulator/Demo endpoint. Bypasses X-Razorpay-Signature check.
 * Accepts "fake" Boolean flag to toggle app spoof simulations.
 */
router.post('/test-fire', async (req, res) => {
  const { fake, txnId, amount, note, status } = req.body;
  
  if (fake === true) {
    console.log("[SIMULATOR] Ignoring fake webhook call to let the session time out.");
    return res.json({ success: true, message: "Fake app attack simulation initiated." });
  }

  // Convert amount (e.g. 100.00 INR) to paise (15000 paise) to match Razorpay structure in simulation
  const paiseAmount = Math.round(parseFloat(amount) * 100);

  // Construct mock Razorpay payment.captured webhook payload
  const mockRazorpayBody = {
    entity: "event",
    account_id: "acc_demo123",
    event: "payment.captured",
    payload: {
      payment: {
        entity: {
          id: txnId || `pay_mock_${Math.floor(Math.random() * 1000000)}`,
          amount: paiseAmount,
          currency: "INR",
          status: status === 'SUCCESS' ? 'captured' : 'failed',
          description: note // Holds "SID-{sessionId}"
        }
      }
    }
  };

  console.log(`[SIMULATOR] Simulating Razorpay webhook captured: ₹${amount} (paise: ${paiseAmount}) for note: ${note}`);
  return await processRazorpayWebhook(req, res, mockRazorpayBody);
});

/**
 * POST /webhook/tamper-demo
 * Demo-only endpoint. Directly modifies a database record without updating the auditHash
 * to simulate a malicious database breach or local override.
 */
router.post('/tamper-demo', async (req, res) => {
  try {
    const { sessionId, status, amount } = req.body;
    const session = await Session.findOne({ sessionId });

    if (!session) {
      return res.status(404).json({ error: "Session not found" });
    }

    if (status) session.status = status;
    if (amount) session.expectedAmount = parseFloat(amount);

    // Save bypassing hash recalculation
    await session.save();

    console.log(`[SECURITY DEMO] Session ${sessionId} tampered in database directly (Hacker Simulation).`);
    res.json({ success: true, message: "Database document hacked (simulated)" });
  } catch (error) {
    console.error("[DEMO TAMPER ERROR]", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
});

module.exports = router;

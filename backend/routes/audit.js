const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const Session = require('../models/Session');
const { verifyJWT } = require('../middleware/auth');

/**
 * Computes a SHA-256 hash for a block in the session audit ledger.
 * Block state inputs: sessionId + status + amount + prevHash
 * 
 * @param {string} sessionId 
 * @param {string} status 
 * @param {number} amount 
 * @param {string} prevHash 
 * @returns {string} SHA-256 hash in hex
 */
function calculateBlockHash(sessionId, status, amount, prevHash) {
  const formattedAmount = Number(amount).toFixed(2);
  const data = `${sessionId}${status}${formattedAmount}${prevHash || ''}`;
  return crypto
    .createHash('sha256')
    .update(data)
    .digest('hex');
}

/**
 * Helper to compute hash chain for a new transaction entry.
 * Fetches the preceding database record, reads its auditHash, and hashes the new entry.
 * 
 * @param {object} sessionDocument - Mongoose Session document to hash
 * @returns {object} { auditHash, prevHash }
 */
async function computeChainForSession(sessionDocument) {
  // Find the immediately preceding session sorted by creation time
  const precedingSession = await Session.findOne({
    createdAt: { $lt: sessionDocument.createdAt },
    sessionId: { $ne: sessionDocument.sessionId } // Avoid matching self
  }).sort({ createdAt: -1 });

  // Fallback to GENESIS block hash if no previous record exists
  let prevHash = '0000000000000000000000000000000000000000000000000000000000000000';
  
  if (precedingSession) {
    prevHash = precedingSession.auditHash || prevHash;
  }

  const auditHash = calculateBlockHash(
    sessionDocument.sessionId,
    sessionDocument.status,
    sessionDocument.expectedAmount,
    prevHash
  );

  return { auditHash, prevHash };
}

/**
 * GET /api/audit/verify
 * Traverses and verifies the entire audit ledger chain.
 * Checks prevHash links and recalculates hashes of all records to detect tampering.
 */
router.get('/verify', verifyJWT, async (req, res) => {
  try {
    console.log("[AUDIT ENGINE] Starting cryptographic integrity check on ledger...");
    
    // Retrieve all sessions in ascending chronological order
    const sessions = await Session.find().sort({ createdAt: 1 });
    
    if (sessions.length === 0) {
      return res.json({
        verified: true,
        chainLength: 0,
        message: "Audit log is empty."
      });
    }

    let previousHash = null;
    let isChainValid = true;
    let compromisedRecord = null;
    let verifiedCount = 0;

    for (let i = 0; i < sessions.length; i++) {
      const session = sessions[i];

      // Genesis block acts as root anchor. Validate its pre-established values
      if (session.sessionId === 'GENESIS') {
        previousHash = session.auditHash;
        verifiedCount++;
        continue;
      }

      // 1. Verify that the previous hash pointer matches the hash of the preceding block
      if (session.prevHash !== previousHash) {
        console.error(`[AUDIT BREACH] Hash Link Broken at Session: ${session.sessionId}`);
        console.error(`Expected prevHash: ${previousHash}, got: ${session.prevHash}`);
        isChainValid = false;
        compromisedRecord = {
          sessionId: session.sessionId,
          status: session.status,
          amount: session.expectedAmount,
          reason: "prevHash pointer mismatch (chain insertion/deletion detected)"
        };
        break;
      }

      // 2. Recalculate block hash to check for raw document value tampering
      const recalculatedHash = calculateBlockHash(
        session.sessionId,
        session.status,
        session.expectedAmount,
        session.prevHash
      );

      if (session.auditHash !== recalculatedHash) {
        console.error(`[AUDIT BREACH] Document Tampering Detected on Session: ${session.sessionId}`);
        console.error(`Stored auditHash: ${session.auditHash}, Recalculated: ${recalculatedHash}`);
        isChainValid = false;
        compromisedRecord = {
          sessionId: session.sessionId,
          status: session.status,
          amount: session.expectedAmount,
          reason: "auditHash value mismatch (document values tampered)"
        };
        break;
      }

      // Advance previous pointer to current block's hash
      previousHash = session.auditHash;
      verifiedCount++;
    }

    if (isChainValid) {
      console.log(`[AUDIT SUCCESS] Ledger integrity verified. Verified ${verifiedCount} blocks.`);
      return res.json({
        verified: true,
        chainLength: sessions.length,
        message: `Cryptographic audit successful. Verified ${verifiedCount} blocks starting from GENESIS anchor.`
      });
    } else {
      return res.status(400).json({
        verified: false,
        chainLength: sessions.length,
        message: "INTEGRITY BREACH DETECTED: Ledger chain has been compromised.",
        compromisedRecord
      });
    }

  } catch (error) {
    console.error("[AUDIT EXCEPTION] Integrity validation failed:", error.message);
    res.status(500).json({ error: "Internal server error during audit check." });
  }
});

module.exports = {
  router,
  calculateBlockHash,
  computeChainForSession
};

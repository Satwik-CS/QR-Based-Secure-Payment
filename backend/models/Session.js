const mongoose = require('mongoose');

const SessionSchema = new mongoose.Schema({
  sessionId: {
    type: String,
    required: true,
    unique: true
  },
  merchantId: {
    type: String,
    required: true
  },
  expectedAmount: {
    type: Number,
    required: true
  },
  currency: {
    type: String,
    default: "INR"
  },
  status: {
    type: String,
    enum: ["PENDING", "VERIFIED", "FAKE", "EXPIRED", "AMOUNT_MISMATCH"],
    default: "PENDING"
  },
  txnId: {
    type: String,
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  expiresAt: {
    type: Date,
    required: true
  },
  // Phase 2 Tamper-Evident Hash Chaining
  auditHash: {
    type: String,
    default: null
  },
  prevHash: {
    type: String,
    default: null
  }
});

// Indexing on sessionId for quick validation and audit lookups
SessionSchema.index({ sessionId: 1 });

module.exports = mongoose.model('Session', SessionSchema);

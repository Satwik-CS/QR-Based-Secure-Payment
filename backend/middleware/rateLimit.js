const rateLimit = require('express-rate-limit');

/**
 * Rate limiter middleware for QR code session creation.
 * Limits merchant session creation requests to 20 per minute.
 * Keyed by merchantId from the request body to enforce merchant-specific limits, 
 * falling back to the client IP address.
 */
const sessionCreateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 20, // Limit each merchantId/IP to 20 requests per windowMs
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  keyGenerator: (req) => {
    // Key limit based on merchantId if provided, else fallback to client IP
    return req.body && req.body.merchantId ? req.body.merchantId : req.ip;
  },
  message: {
    error: "Too many QR codes generated. Please wait a minute before trying again."
  }
});

module.exports = {
  sessionCreateLimiter
};

const crypto = require('crypto');

/**
 * Express middleware to verify incoming bank webhook HMAC-SHA256 signatures.
 * Expects signature in the 'X-Webhook-Signature' header.
 * The signature is validated against the raw stringified JSON body of the request.
 */
function verifyWebhookSignature(req, res, next) {
  const signature = req.headers['x-webhook-signature'];
  if (!signature) {
    console.warn("[SECURITY WARNING] Webhook received without X-Webhook-Signature header.");
    return res.status(401).json({ error: "Authentication failed: Missing X-Webhook-Signature header" });
  }

  const webhookSecret = process.env.WEBHOOK_SECRET;
  if (!webhookSecret) {
    console.error("[SERVER ERROR] WEBHOOK_SECRET is not configured in environment variables.");
    return res.status(500).json({ error: "Internal server configuration error" });
  }

  // Serialize the request body. Ensure JSON.stringify output matches signature origin serialization
  const payload = JSON.stringify(req.body);
  
  const expectedSignature = crypto
    .createHmac('sha256', webhookSecret)
    .update(payload)
    .digest('hex');

  try {
    // Convert to buffers for time-constant timingSafeEqual check.
    // This blocks timing attacks targeting the HMAC string comparison.
    const signatureBuffer = Buffer.from(signature, 'hex');
    const expectedBuffer = Buffer.from(expectedSignature, 'hex');

    if (signatureBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(signatureBuffer, expectedBuffer)) {
      console.warn("[SECURITY ALERT] Webhook signature mismatch detected.");
      return res.status(401).json({ error: "Authentication failed: Webhook signature mismatch" });
    }
  } catch (error) {
    console.error("[SECURITY ERROR] Error comparing webhook signatures:", error.message);
    return res.status(400).json({ error: "Invalid signature format" });
  }

  // Authenticated successfully, proceed
  next();
}

module.exports = {
  verifyWebhookSignature
};

const crypto = require('crypto');

/**
 * Generates an HMAC-SHA256 signature for the payment session.
 * Formula: HMAC(sessionId + amount + merchantId, SERVER_SECRET)
 * 
 * @param {string} sessionId 
 * @param {number} amount 
 * @param {string} merchantId 
 * @param {string} secret 
 * @returns {string} HMAC signature hex
 */
function generateSignature(sessionId, amount, merchantId, secret) {
  // Ensure amount is formatted consistently (e.g. 2 decimal places) to match signature verification
  const formattedAmount = Number(amount).toFixed(2);
  const data = `${sessionId}${formattedAmount}${merchantId}`;
  return crypto
    .createHmac('sha256', secret)
    .update(data)
    .digest('hex');
}

/**
 * Constructs a secure, signed UPI deep-link QR payload.
 * 
 * @param {object} params
 * @param {string} params.merchantUPI - The merchant's VPA/UPI ID
 * @param {string} params.merchantName - The merchant's name
 * @param {string} params.sessionId - The unique session ID
 * @param {number} params.amount - The transaction amount
 * @param {string} params.merchantId - The unique identifier of the merchant
 * @param {string} params.secret - Server HMAC secret key
 * @returns {string} Signed UPI URL
 */
function generateQrPayload({ merchantUPI, merchantName, sessionId, amount, merchantId, secret }) {
  const formattedAmount = Number(amount).toFixed(2);
  const signature = generateSignature(sessionId, formattedAmount, merchantId, secret);
  
  // URL encode parameters for safe transmission
  const encodedMerchantUPI = encodeURIComponent(merchantUPI);
  const encodedMerchantName = encodeURIComponent(merchantName);
  
  // Note format is 'SID-{sessionId}'. Length check:
  // "SID-" (4 chars) + UUID v4 (36 chars) = 40 chars.
  // This is well within the typical 50 character limit for UPI 'tn' (transaction note) field.
  const note = `SID-${sessionId}`;
  
  return `upi://pay?pa=${encodedMerchantUPI}&pn=${encodedMerchantName}&am=${formattedAmount}&cu=INR&tn=${note}&sig=${signature}`;
}

module.exports = {
  generateSignature,
  generateQrPayload
};

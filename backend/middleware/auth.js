const jwt = require('jsonwebtoken');

/**
 * Middleware to authenticate merchant requests using JWT.
 * Expects header: Authorization: Bearer <token>
 */
function verifyJWT(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader) {
    console.warn("[AUTH WARNING] Blocked request: Missing Authorization header.");
    return res.status(401).json({ error: "Access denied. Missing Authorization header." });
  }

  // Expect 'Bearer <token>' format
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return res.status(401).json({ error: "Access denied. Invalid Authorization format. Use Bearer <token>" });
  }

  const token = parts[1];
  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret) {
    console.error("[SERVER ERROR] JWT_SECRET is not configured in environment variables.");
    return res.status(500).json({ error: "Server authentication configuration error." });
  }

  try {
    const decoded = jwt.verify(token, jwtSecret);
    
    // Attach decoded merchant context to request object
    req.merchant = {
      merchantId: decoded.merchantId
    };
    
    next();
  } catch (error) {
    console.warn(`[AUTH WARNING] Blocked request: Invalid or expired token. ${error.message}`);
    return res.status(403).json({ error: "Authentication failed. Token is invalid or expired." });
  }
}

module.exports = {
  verifyJWT
};
